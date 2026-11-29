import { BlockList, isIP } from "node:net";
import type { ProxySetting } from "#http";

// The proxies a server trusts (H42): the addresses a connection may come from for its `X-Forwarded-For`, `-Proto` and `-Host` to be believed. A client can send those headers as
// it likes, so they're read only from a connection a trusted proxy made, and then from the right: the address in the chain nearest the server that isn't itself a proxy is the client.
// A setting is a list of addresses and subnets (`10.0.0.1`, `10.0.0.0/8`, `fd00::/8`), with the names `loopback` (127.0.0.0/8 and ::1) and `private` (loopback and the private ranges),
// or `"*"` for every connection — only for a server that can't be reached except through its proxy.
export default class TrustedProxies {
  private readonly list = new BlockList();
  private readonly everything: boolean;

  constructor(setting: ProxySetting) {
    this.everything = setting === "*";

    if(this.everything)
      return;

    for(const entry of setting as readonly string[]) {
      const name = entry.trim().toLowerCase();

      if(name == "loopback" || name == "private") {
        this.list.addSubnet("127.0.0.0", 8, "ipv4");
        this.list.addAddress("::1", "ipv6");

        if(name == "private") {
          this.list.addSubnet("10.0.0.0", 8, "ipv4");
          this.list.addSubnet("172.16.0.0", 12, "ipv4");
          this.list.addSubnet("192.168.0.0", 16, "ipv4");
          this.list.addSubnet("fc00::", 7, "ipv6");
        }

        continue;
      }

      const [address = "", prefix] = name.split("/");
      const family = isIP(address) == 4 ? "ipv4" : isIP(address) == 6 ? "ipv6" : null;
      const bits = prefix === undefined ? null : Number(prefix);

      if(!family || (bits !== null && (!Number.isInteger(bits) || bits < 0 || bits > (family == "ipv4" ? 32 : 128))))
        throw new Error(`"${entry}" isn't a trusted proxy: an address (10.0.0.1), a subnet (10.0.0.0/8), loopback, private, or "*".`);

      if(bits === null)
        this.list.addAddress(address, family);
      else
        this.list.addSubnet(address, bits, family);
    }
  }

  // Whether a connection from this address is a trusted proxy's.
  trusts(address: string | undefined): boolean {
    if(this.everything)
      return true;

    const plain = TrustedProxies.plain(address);

    return !!plain && isIP(plain) > 0 && this.list.check(plain, isIP(plain) == 4 ? "ipv4" : "ipv6");
  }

  // An address as plain IPv4 or IPv6: an IPv4 one a dual-stack socket reports as `::ffff:1.2.3.4` is `1.2.3.4`.
  static plain(address: string | undefined): string | undefined {
    if(!address)
      return undefined;

    const trimmed = address.trim().replace(/^\[|\]$/g, "");

    return trimmed.toLowerCase().startsWith("::ffff:") && isIP(trimmed.slice(7)) == 4 ? trimmed.slice(7) : trimmed;
  }
}
