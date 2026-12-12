// Loopback, mDNS names and private network addresses.
const LOCAL_HOST = /^(localhost|.+\.localhost|.+\.local|\[::1\]|(127|10)(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2})$/

export const isLocalHost = (hostname: string) => LOCAL_HOST.test(hostname)
