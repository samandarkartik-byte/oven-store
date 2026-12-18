#!/usr/bin/perl
# Local server for OVÉN: static files + Razorpay payment API.
# Uses only Perl modules built into macOS.
# Usage:  perl serve.pl [port]     then open http://localhost:8080
#
# Razorpay keys are read from .env (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).
# The secret never leaves this process: the browser only ever sees the key id.
#
#   POST /api/checkout/order   {cart, coupon, shipping, payment, customer}
#        -> prices the cart here (from js/data.js, never trusting browser totals),
#           creates a Razorpay order (online) or records a COD order.
#   POST /api/checkout/verify  {razorpay_order_id, razorpay_payment_id, razorpay_signature}
#        -> checks the HMAC-SHA256 signature, fetches the payment, marks the order paid.
#   GET  /api/orders/<id>      -> order summary for the confirmation page.
use strict; use warnings; use utf8;
use HTTP::Daemon; use HTTP::Status; use HTTP::Tiny; use JSON::PP;
use Digest::SHA qw(hmac_sha256_hex sha256_hex); use MIME::Base64 qw(encode_base64);
use File::Basename qw(dirname); use Cwd qw(abs_path); use File::Glob qw(bsd_glob);

# macOS kills a forked child that first touches Objective-C system frameworks (the HTTPS call to
# Razorpay does, via DNS/proxy lookup), so start with fork safety off. Re-exec once to apply it.
unless (($ENV{OBJC_DISABLE_INITIALIZE_FORK_SAFETY} // q()) eq q(YES)) {
  $ENV{OBJC_DISABLE_INITIALIZE_FORK_SAFETY} = q(YES);
  exec($^X, abs_path($0), @ARGV) or die "re-exec failed: $!\n";
}
# A browser that cancels a request mid-response must not kill the server (SIGPIPE, exit 141).
$SIG{PIPE} = "IGNORE";
# Hosting services such as Render choose the port with PORT. The Dockerfile sets OVEN_PUBLIC so the
# server is reachable from outside; on your own computer it stays private to this machine.
my $port = shift || $ENV{PORT} || 8080;
my $bind = $ENV{OVEN_PUBLIC} ? "0.0.0.0" : "127.0.0.1";
my $root = dirname(abs_path($0));
my $orders_dir = "$root/orders";
my %types = (html => 'text/html; charset=utf-8', css => 'text/css', js => 'text/javascript',
  svg => 'image/svg+xml', png => 'image/png', jpg => 'image/jpeg', webp => 'image/webp', json => 'application/json', ico => 'image/x-icon');
my $JSON = JSON::PP->new->utf8->canonical;

# ---------- config ----------
my %env;
if (open(my $fh, '<', "$root/.env")) {
  while (<$fh>) { next if /^\s*(#|$)/; $env{$1} = $2 if /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/; }
  close $fh;
}
my $KEY_ID = $ENV{RAZORPAY_KEY_ID} // $env{RAZORPAY_KEY_ID} // '';
my $KEY_SECRET = $ENV{RAZORPAY_KEY_SECRET} // $env{RAZORPAY_KEY_SECRET} // '';
# Forgive stray spaces, line breaks or quotes picked up when the keys were pasted.
s{^[\s"']+|[\s"']+$}{}g for $KEY_ID, $KEY_SECRET;
# Describe the shape of the keys in the log (never the keys themselves) to make setup mistakes visible.
warn sprintf("Razorpay key id: %s, %d characters (expected 23). Secret: %s, %d characters (expected 24).\n",
  $KEY_ID =~ /^rzp_test_/ ? "test key" : $KEY_ID eq "" ? "MISSING" : "NOT a test key id", length $KEY_ID,
  $KEY_SECRET eq "" ? "MISSING" : $KEY_SECRET =~ /^rzp_/ ? "looks like a key id, not a secret" : "present", length $KEY_SECRET);
if ($ENV{OVEN_PUBLIC} && $KEY_ID !~ /^rzp_test_/) { # a college project must never take real money
  warn "Only Razorpay TEST keys (rzp_test_...) are accepted online.\n" if $KEY_ID; $KEY_ID = $KEY_SECRET = "";
}
warn "WARNING: Razorpay keys missing from .env — online payment will fail.\n" unless $KEY_ID && $KEY_SECRET;
mkdir $orders_dir unless -d $orders_dir;

# ---------- catalogue (parsed from js/data.js so prices live in one place) ----------
sub load_catalogue {
  open(my $fh, '<:utf8', "$root/js/data.js") or die "Cannot read js/data.js: $!";
  local $/; my $src = <$fh>; close $fh;
  my %products;
  my ($plist) = $src =~ /export const PRODUCTS = \[(.*?)\n\];/s;
  for my $block (split /\n  \{\n/, $plist // '') {
    my ($id) = $block =~ /\bid: '([\w-]+)'/ or next;
    my ($price) = $block =~ /\bprice: (\d+)/; my ($mrp) = $block =~ /\bmrp: (\d+)/;
    my ($name) = $block =~ /\bname: '([^']+)'/;
    my %packs; if ($block =~ /packs: \[(.*?)\]/s) { my $p = $1; $packs{$1} = $2 while $p =~ /id: (\d+)[^}]*?add: (\d+)/g; }
    my %colors; $colors{$1} = $2 while $block =~ /\{ id: '([\w-]+)', name: '([^']+)'/g;
    $products{$id} = { price => $price, mrp => $mrp, name => $name, packs => \%packs, colors => \%colors };
  }
  my ($mono) = $src =~ /MONOGRAM_PRICE = (\d+)/;
  my %coupons; my ($clist) = $src =~ /export const COUPONS = \{(.*?)\n\};/s;
  while (($clist // '') =~ /(\w+): \{ type: '(\w+)'(?:, value: (\d+))?(?:, min: (\d+))?/g) {
    $coupons{$1} = { type => $2, value => $3 // 0, min => $4 // 0 };
  }
  die "Could not parse products from js/data.js\n" unless %products && $mono;
  return { products => \%products, monogram => $mono, coupons => \%coupons };
}

# Mirrors totals() in js/store.js. Returns ({lines, subtotal, discount, shipping, cod, total}, error).
sub price_cart {
  my ($body) = @_;
  my $cat = load_catalogue();
  my $cart = $body->{cart};
  return (undef, 'Your bag is empty.') unless ref $cart eq 'ARRAY' && @$cart;
  return (undef, 'Too many items.') if @$cart > 50;
  my (@lines, $subtotal);
  for my $i (@$cart) {
    return (undef, 'Invalid item.') unless ref $i eq 'HASH';
    my $p = $cat->{products}{ $i->{id} // '' } or return (undef, 'Unknown product in bag.');
    my $qty = $i->{qty} // 0;
    return (undef, 'Invalid quantity.') unless $qty =~ /^\d+$/ && $qty >= 1 && $qty <= 10;
    my $mono = ref $i->{monogram} eq 'HASH' && length($i->{monogram}{text} // '') ? 1 : 0;
    my $unit = $p->{price} + ($mono ? $cat->{monogram} : 0);
    if (%{ $p->{packs} } && defined $i->{pack}) {
      return (undef, 'Invalid pack.') unless exists $p->{packs}{ $i->{pack} };
      $unit += $p->{packs}{ $i->{pack} };
    }
    $subtotal += $unit * $qty;
    push @lines, { id => $i->{id}, name => $p->{name}, qty => $qty + 0, unit => $unit, model => $i->{model},
      brand => $i->{brand}, color => $p->{colors}{ $i->{color} // '' }, pack => $i->{pack},
      monogram => $mono ? { text => substr($i->{monogram}{text}, 0, 4), foil => $i->{monogram}{foil} } : undef };
  }
  my $discount = 0; my $code = uc($body->{coupon} // ''); $code =~ s/\s//g;
  if (my $c = $cat->{coupons}{$code}) {
    my $ok = !($c->{min} && $subtotal < $c->{min});
    $ok &&= grep { $_->{monogram} } @lines if $c->{type} eq 'monogram';
    if ($ok) {
      $discount = int($subtotal * $c->{value} / 100 + 0.5) if $c->{type} eq 'pct';
      $discount = $c->{value} if $c->{type} eq 'flat';
      if ($c->{type} eq 'monogram') { $discount += $cat->{monogram} * $_->{qty} for grep { $_->{monogram} } @lines; }
    } else { $code = '' }
  } else { $code = '' }
  my $after = $subtotal - $discount;
  my $shipping = ($body->{shipping} // '') eq 'express' ? 149 : ($after >= 999 ? 0 : 79);
  my $cod = ($body->{payment} // '') eq 'cod' ? 49 : 0;
  return ({ lines => \@lines, subtotal => $subtotal, discount => $discount, coupon => $code,
    shipping => $shipping, cod => $cod, total => $after + $shipping + $cod }, undef);
}

# ---------- orders on disk ----------
sub new_order_id { my @c = ('A'..'Z', 2..9); 'AR' . join('', map { $c[rand @c] } 1..8) }
sub save_order { my ($o) = @_; open(my $fh, '>', "$orders_dir/$o->{id}.json") or die $!; print $fh JSON::PP->new->utf8->canonical->pretty->encode($o); close $fh; }
sub load_order {
  my ($id) = @_; return undef unless ($id // '') =~ /^AR[A-Z0-9]{8}$/;
  open(my $fh, '<', "$orders_dir/$id.json") or return undef; local $/; my $o = $JSON->decode(<$fh>); close $fh; $o;
}
sub find_by_rzp_order {
  my ($rzp) = @_;
  for my $f (bsd_glob("$orders_dir/AR*.json")) { my ($id) = $f =~ /(AR\w+)\.json$/; my $o = load_order($id); return $o if $o && ($o->{razorpay_order_id} // '') eq $rzp; }
  undef;
}

# ---------- Razorpay REST ----------
my $http = HTTP::Tiny->new(timeout => 20, verify_SSL => 1, keep_alive => 0);
sub rzp {
  my ($method, $path, $payload) = @_;
  my $res = $http->request($method, "https://api.razorpay.com/v1$path", {
    headers => { Authorization => 'Basic ' . encode_base64("$KEY_ID:$KEY_SECRET", ''), 'Content-Type' => 'application/json' },
    ($payload ? (content => $JSON->encode($payload)) : ()) });
  warn "Razorpay transport error: $res->{content}" if $res->{status} == 599;
  my $data = eval { $JSON->decode($res->{content}) } || {};
  return ($res->{success} ? $data : undef, $data->{error}{description} || "Razorpay error $res->{status}");
}

sub clean_customer {
  my ($c) = @_; $c = {} unless ref $c eq 'HASH';
  my %out; for (qw(name email phone address city state pin note)) { my $v = $c->{$_} // ''; $v = substr("$v", 0, 300); $out{$_} = $v; }
  return \%out;
}

# ---------- API handlers ----------
sub api_order {
  my ($body) = @_;
  my ($t, $err) = price_cart($body); return (400, { error => $err }) if $err;
  my $cust = clean_customer($body->{customer});
  return (400, { error => 'Please complete your delivery details.' }) unless $cust->{name} && $cust->{phone} =~ /^\d{10}$/ && $cust->{pin} =~ /^\d{6}$/;
  my $payment = ($body->{payment} // '') eq 'cod' ? 'cod' : 'online';
  my $order = { id => new_order_id(), created => time, status => $payment eq 'cod' ? 'confirmed' : 'awaiting_payment',
    payment => $payment, shipping_method => ($body->{shipping} // '') eq 'express' ? 'express' : 'standard', customer => $cust, %$t };
  if ($payment eq 'online') {
    my ($rz, $e) = rzp(POST => '/orders', { amount => $t->{total} * 100, currency => 'INR', receipt => $order->{id},
      notes => { store_order => $order->{id}, customer => $cust->{name} } });
    return (502, { error => "Could not start payment: $e" }) unless $rz;
    $order->{razorpay_order_id} = $rz->{id};
  }
  save_order($order);
  return (200, { order_id => $order->{id}, total => $t->{total}, amount => $t->{total} * 100, currency => 'INR',
    ($payment eq 'online' ? (key_id => $KEY_ID, razorpay_order_id => $order->{razorpay_order_id}) : ()) });
}

sub api_verify {
  my ($body) = @_;
  my ($oid, $pid, $sig) = map { $body->{$_} // '' } qw(razorpay_order_id razorpay_payment_id razorpay_signature);
  return (400, { error => 'Missing payment details.' }) unless $oid && $pid && $sig;
  my $order = find_by_rzp_order($oid) or return (404, { error => 'Order not found.' });
  my $expected = hmac_sha256_hex("$oid|$pid", $KEY_SECRET);
  return (400, { error => 'Payment signature mismatch — payment not verified.' }) unless lc($sig) eq $expected;
  # Double-check with Razorpay that the money is really there and matches.
  my ($pay, $e) = rzp(GET => "/payments/$pid");
  return (502, { error => "Could not confirm payment: $e" }) unless $pay;
  return (400, { error => 'Payment does not match this order.' })
    unless ($pay->{order_id} // '') eq $oid && $pay->{amount} == $order->{total} * 100 && $pay->{status} =~ /^(captured|authorized)$/;
  @$order{qw(status razorpay_payment_id paid_at method)} = ('paid', $pid, time, $pay->{method});
  save_order($order);
  return (200, { ok => JSON::PP::true, order_id => $order->{id} });
}

# Setup check for hosting: shape and a short one-way fingerprint of each key, never the key itself.
sub api_status {
  my $shape = sub { my ($v) = @_; $v eq "" ? "missing" : length($v) . " characters, fingerprint " . substr(sha256_hex($v), 0, 6) };
  return (200, { version => substr($ENV{RENDER_GIT_COMMIT} // "local", 0, 7), key_id => $shape->($KEY_ID), key_secret => $shape->($KEY_SECRET) });
}

sub api_get_order {
  my ($id) = @_;
  my $o = load_order($id) or return (404, { error => 'Order not found.' });
  my %pub = map { $_ => $o->{$_} } qw(id created status payment method shipping_method lines subtotal discount coupon shipping cod total);
  $pub{customer} = { map { $_ => $o->{customer}{$_} } qw(name city state pin address) };
  return (200, \%pub);
}

# ---------- server loop ----------
my $d = HTTP::Daemon->new(LocalAddr => $bind, LocalPort => $port, ReuseAddr => 1, Listen => 128) or die "Cannot listen on $port: $!";
binmode(STDOUT, ":encoding(UTF-8)"); binmode(STDERR, ":encoding(UTF-8)");
print "OVÉN running at http://localhost:$port\n";
$| = 1;
sub send_json { my ($c, $code, $data) = @_; my $r = HTTP::Response->new($code);
  $r->header('Content-Type' => 'application/json', 'Cache-Control' => 'no-store', 'Connection' => 'close'); $r->content($JSON->encode($data)); $c->send_response($r); }

# Each connection gets its own process: browsers open speculative "preconnect" sockets that may
# never send a request, and in a single-threaded loop one of those froze the whole site.
$SIG{CHLD} = "IGNORE"; # auto-reap children
$SIG{TERM} = sub { exit 0 }; # stop promptly when the host shuts the server down
while (1) {
  my $c = $d->accept or next; # accept can be interrupted by a child exiting
  my $pid = fork;
  if (!defined $pid) { warn "fork failed: $!\n"; $c->close; next; }
  if ($pid) { $c->close; next; } # parent: straight back to accepting
  srand(); # fresh random seed per child, so order ids never repeat
  $c->timeout(15); # an idle socket gives up after 15 s instead of hanging
  if (my $r = $c->get_request) {
    my $path = $r->uri->path; $path =~ s/%([0-9A-Fa-f]{2})/chr(hex($1))/eg;
    if ($path =~ m{^/api/}) {
      my ($code, $data) = eval {
        my $body = $r->method eq 'POST' ? ($JSON->decode($r->content || '{}')) : {};
        die "bad body\n" unless ref $body eq 'HASH';
        if ($r->method eq 'POST' && $path eq '/api/checkout/order') { return api_order($body) }
        if ($r->method eq 'POST' && $path eq '/api/checkout/verify') { return api_verify($body) }
        if ($r->method eq 'GET' && $path eq '/api/status') { return api_status() }
        if ($r->method eq 'GET' && $path =~ m{^/api/orders/(\w+)$}) { return api_get_order($1) }
        return (404, { error => 'Not found' });
      };
      ($code, $data) = (400, { error => 'Bad request' }) if $@ || !$code;
      warn "API error: $@" if $@;
      send_json($c, $code, $data);
    } else {
      $path = '/index.html' if $path eq '/';
      # only the pages, js/ and css/ are public: never secrets, server code or order records
      if ($path !~ m{^/(?:[\w-]+\.html|(?:js|css)/[\w-]+\.(?:js|css))\z}) { $c->send_error(RC_FORBIDDEN); }
      elsif (-f (my $file = "$root$path")) {
        my ($ext) = $file =~ /\.(\w+)$/;
        my $res = HTTP::Response->new(200);
        $res->header('Content-Type' => $types{lc($ext // '')} // 'application/octet-stream');
        $res->header('Cache-Control' => 'no-cache', 'Connection' => 'close');
        open(my $fh, '<:raw', $file); local $/; $res->content(<$fh>); close $fh;
        $c->send_response($res);
      } else { $c->send_error(RC_NOT_FOUND); }
    }
  }
  $c->close;
  exit 0;
}
