// trafficLabel.js - Translates raw network fields to plain-English labels and resolves device names

const KNOWN_PORTS = {
  53:   { label: 'DNS Lookup',           desc: 'Checking a domain name address',     category: 'system' },
  5353: { label: 'Local Discovery',      desc: 'Finding devices on Wi-Fi network',   category: 'system' },
  67:   { label: 'DHCP IP Assignment',   desc: 'Device requesting an IP address',    category: 'system' },
  68:   { label: 'DHCP IP Assignment',   desc: 'Router assigning IP address',       category: 'system' },
  123:  { label: 'Clock Synchronization', desc: 'Syncing system time with internet',category: 'system' },
  443:  { label: 'Secure Web Traffic',   desc: 'Encrypted HTTPS website session',   category: 'normal' },
  80:   { label: 'Standard Web Traffic', desc: 'HTTP website connection',           category: 'normal' },
  8080: { label: 'Alternate Web Traffic',desc: 'Secondary web service session',      category: 'normal' },
  22:   { label: 'Remote Terminal (SSH)',desc: 'Secure remote command line access', category: 'notable' },
  3389: { label: 'Remote Desktop (RDP)', desc: 'Windows Remote Desktop connection',  category: 'notable' },
  445:  { label: 'File Sharing (SMB)',   desc: 'Network folder / file sharing',     category: 'notable' },
  139:  { label: 'NetBIOS Sharing',      desc: 'Legacy Windows file sharing',       category: 'notable' },
  21:   { label: 'FTP File Transfer',    desc: 'File transfer protocol session',    category: 'notable' },
  25:   { label: 'Email Sending',        desc: 'Outgoing SMTP email traffic',       category: 'normal' },
  587:  { label: 'Secure Email Sending', desc: 'Encrypted SMTP email traffic',      category: 'normal' },
  993:  { label: 'Email Retrieval',      desc: 'IMAP secure email sync',            category: 'normal' },
  3306: { label: 'Database Connection',  desc: 'MySQL database query traffic',      category: 'notable' },
  5432: { label: 'Database Connection',  desc: 'PostgreSQL database traffic',       category: 'notable' },
  6379: { label: 'Database Cache',       desc: 'Redis cache query traffic',         category: 'notable' },
  1900: { label: 'Device Discovery',     desc: 'UPnP smart device detection',       category: 'system' },
  137:  { label: 'Name Resolution',      desc: 'Local network name lookup',         category: 'system' },
  138:  { label: 'Local Announcement',   desc: 'Local network broadcast',           category: 'system' },
};

const BROADCAST_IPS = ['255.255.255.255', '192.168.1.255', '192.168.0.255', '224.0.0.1', '224.0.0.251', '239.255.255.250'];
const MULTICAST_PREFIX = ['224.', '239.', 'ff02::', 'ff01::'];

/**
 * Resolves raw IP address into a human-understandable device or service name
 */
export function getDeviceName(ip) {
  if (!ip || ip === '0.0.0.0' || ip === '—') return 'Unknown Device';

  if (ip.startsWith('192.168.1.71') || ip === '127.0.0.1' || ip === '::1') {
    return 'This Computer (Your PC)';
  }
  if (ip === '192.168.1.1' || ip === '192.168.0.1' || ip === '10.0.0.1') {
    return 'Wi-Fi Router / Gateway';
  }
  if (BROADCAST_IPS.includes(ip)) {
    return 'Wi-Fi Broadcast (All Local Devices)';
  }
  if (MULTICAST_PREFIX.some(p => ip.startsWith(p))) {
    return 'Local Device Discovery (mDNS)';
  }
  if (ip.startsWith('172.217.') || ip.startsWith('142.250.') || ip.startsWith('8.8.')) {
    return 'Google Cloud / Internet Service';
  }
  if (ip.startsWith('20.42.') || ip.startsWith('13.107.') || ip.startsWith('52.')) {
    return 'Microsoft Azure / Windows Update';
  }
  if (ip.startsWith('159.41.') || ip.startsWith('140.82.')) {
    return 'External Cloud Host';
  }
  if (ip.startsWith('121.91.')) {
    return 'Internet Provider Host';
  }
  if (ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.16.') || ip.startsWith('fe80:')) {
    return 'Connected Local Device (' + ip + ')';
  }
  return 'External Web Host (' + ip + ')';
}

/**
 * Returns plain-language activity breakdown for a packet or log record
 */
export function getTrafficLabel(pkt) {
  const dport = parseInt(pkt.destination_port || pkt.dst_port || pkt.source_port || 0);
  const sport = parseInt(pkt.source_port || pkt.src_port || 0);
  const dst = pkt.destination_ip || pkt.dst_ip || '';
  const proto = (pkt.protocol || '').toUpperCase();

  if (BROADCAST_IPS.includes(dst) || MULTICAST_PREFIX.some(p => dst.startsWith(p))) {
    return { label: 'Local Wi-Fi Broadcast', desc: 'Device announcing presence to nearby Wi-Fi devices', category: 'system', icon: '📡' };
  }
  if (proto === 'ICMP') {
    return { label: 'Network Ping Check', desc: 'Checking if a device on network is alive', category: 'system', icon: '🔔' };
  }
  if (KNOWN_PORTS[dport]) {
    const entry = KNOWN_PORTS[dport];
    const icon = (dport === 53 || dport === 5353) ? '🔍' : dport === 443 ? '🔒' : (dport === 80 || dport === 8080) ? '🌐' : (dport === 22 || dport === 3389) ? '🖥️' : (dport === 25 || dport === 587 || dport === 993) ? '📧' : (dport === 67 || dport === 68) ? '🏷️' : dport === 123 ? '🕐' : '🔗';
    return { ...entry, icon };
  }
  if (KNOWN_PORTS[sport]) {
    const entry = KNOWN_PORTS[sport];
    return { ...entry, label: entry.label + ' (Response)', icon: '↩️' };
  }
  if (dport > 1024) {
    return { label: 'App Internet Connection', desc: 'Software or browser connecting to web server', category: 'normal', icon: '📱' };
  }
  return { label: 'Routine Network Traffic', desc: 'Standard data exchange between devices', category: 'normal', icon: '🔗' };
}

export function isSystemTraffic(pkt) {
  return getTrafficLabel(pkt).category === 'system';
}

export function getSeverityLabel(severity, prediction) {
  const s = (severity || '').toLowerCase();
  const p = (prediction || '').toLowerCase();

  if (p === 'safe' || p === 'normal' || s === 'none') {
    return { text: 'Safe Routine Traffic', color: '#10b981', bg: 'rgba(16,185,129,0.1)', icon: '✅' };
  }
  if (s === 'low') {
    return { text: 'AI Flag (Routine Background)', color: '#64748b', bg: 'rgba(100,116,139,0.1)', icon: '🔵' };
  }
  if (s === 'medium') {
    return { text: 'Unusual Traffic Pattern', color: '#eab308', bg: 'rgba(234,179,8,0.1)', icon: '⚠️' };
  }
  if (s === 'high') {
    return { text: 'Suspicious Connection', color: '#f97316', bg: 'rgba(249,115,22,0.1)', icon: '🚨' };
  }
  if (s === 'critical') {
    return { text: 'Active Threat Detected', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', icon: '🔴' };
  }
  return { text: 'Normal Activity', color: '#94a3b8', bg: 'rgba(148,163,184,0.1)', icon: '🔍' };
}

export function groupByDevice(packets) {
  const devices = {};
  for (const pkt of packets) {
    const ip = pkt.source_ip || 'unknown';
    if (!devices[ip]) devices[ip] = { ip, name: getDeviceName(ip), packets: [], lastSeen: null, hasAttack: false };
    devices[ip].packets.push(pkt);
    devices[ip].lastSeen = pkt.timestamp;
    if ((pkt.prediction || '').toLowerCase() === 'attack') devices[ip].hasAttack = true;
  }
  return Object.values(devices).sort((a, b) => {
    if (a.hasAttack !== b.hasAttack) return a.hasAttack ? -1 : 1;
    return b.packets.length - a.packets.length;
  });
}