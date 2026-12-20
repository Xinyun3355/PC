const $ = id => document.getElementById(id);
const fmtBytes = n => {
  if (!Number.isFinite(n)) return '--';
  const units = ['B','KB','MB','GB','TB']; let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};
const clamp = n => Math.max(0, Math.min(100, Number(n) || 0));
function setMeter(id, value) {
  const v = clamp(value); $(id).style.width = `${v}%`;
  $(id.replace('bar','value')).textContent = v.toFixed(0);
}
function render(stats) {
  if (!stats.ok) throw new Error(stats.error);
  setMeter('cpu-bar', stats.cpu.usage);
  setMeter('ram-bar', stats.memory.total ? stats.memory.used / stats.memory.total * 100 : 0);
  $('system-name').textContent = stats.os;
  $('cpu-name').textContent = stats.cpuName || '处理器信息不可用';
  $('ram-detail').textContent = `${fmtBytes(stats.memory.used)} / ${fmtBytes(stats.memory.total)}`;
  $('ram-free').textContent = fmtBytes(stats.memory.available);
  $('cores').innerHTML = stats.cpu.cores.length
    ? stats.cpu.cores.map((v,i) => `<div class="core"><span>核心 ${i+1}</span><b>${clamp(v).toFixed(0)}%</b><div class="tiny-meter"><i style="width:${clamp(v)}%"></i></div></div>`).join('')
    : '<span class="empty">核心数据暂不可用</span>';
  $('disks').innerHTML = stats.disks.length ? stats.disks.map(d => {
    const pct = clamp(d.use);
    return `<div class="disk"><div class="disk-top"><b>${escapeHtml(d.mount || '磁盘')}</b><span>${fmtBytes(d.used)} / ${fmtBytes(d.size)} · ${pct.toFixed(0)}%</span></div><div class="meter"><i style="width:${pct}%"></i></div></div>`;
  }).join('') : '<div class="empty">未检测到磁盘分区</div>';
  $('network').innerHTML = stats.network.length ? stats.network.map(n =>
    `<div class="net-row"><b>${escapeHtml(n.iface)}</b><span><em>↓</em> ${fmtBytes(n.rx_sec)}/s</span><span><em>↑</em> ${fmtBytes(n.tx_sec)}/s</span></div>`
  ).join('') : '<div class="empty">暂无活动网络接口</div>';
  $('hw-cpu').textContent = stats.cpuName || '不可用';
  $('hw-gpu').textContent = stats.gpu.length ? stats.gpu.join('、') : '未检测到 / 不可用';
  $('hw-temp').textContent = stats.temperature ? `${stats.temperature.toFixed(1)} °C` : '暂不可用';
  $('hw-os').textContent = stats.os;
  $('updated').textContent = new Date(stats.timestamp).toLocaleTimeString();
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
async function refresh() {
  try { render(await window.monitor.getStats()); }
  catch (e) { $('system-name').textContent = `读取失败：${e.message}`; }
}
refresh();
setInterval(refresh, 2000);
