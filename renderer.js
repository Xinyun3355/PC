const $ = id => document.getElementById(id);
const history = { cpu: [], ram: [] };
const maxPoints = 40;
const titles = {overview:'性能概览',cpu:'CPU',memory:'内存',disk:'磁盘',network:'网络',gpu:'GPU'};
let latest = null;

function bytes(n) {
  if (!Number.isFinite(Number(n))) return '--';
  let v = Number(n), i = 0; const u = ['B','KB','MB','GB','TB'];
  while (v >= 1024 && i < u.length-1) { v /= 1024; i++; }
  return `${v.toFixed(i ? 1 : 0)} ${u[i]}`;
}
function rate(n) { return `${bytes(n)}/s`; }
function pct(n) { return Math.max(0,Math.min(100,Number(n)||0)); }
function safeText(v) { return String(v ?? '--').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function meter(id, value) { const el=$(id); if(el) el.style.width=`${pct(value)}%`; }
function setText(id, value) { const el=$(id); if(el) el.textContent=value; }
function drawChart(id, values, max=100) {
  const canvas=$(id); if(!canvas) return;
  const rect=canvas.getBoundingClientRect(); const dpr=window.devicePixelRatio||1;
  const w=Math.max(260,rect.width), h=Number(canvas.getAttribute('height'))||160;
  canvas.width=w*dpr; canvas.height=h*dpr;
  const ctx=canvas.getContext('2d'); ctx.scale(dpr,dpr);
  ctx.clearRect(0,0,w,h);
  ctx.strokeStyle='#e8ebf2'; ctx.lineWidth=1;
  for(let i=1;i<=3;i++){const y=h*i/4;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  if(!values.length)return;
  const pts=values.map((v,i)=>({x:values.length===1?w:i/(maxPoints-1)*w,y:h-8-(pct(v)/max)*(h-20)}));
  ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
  ctx.strokeStyle='#2563eb';ctx.lineWidth=2.5;ctx.stroke();
  const last=pts[pts.length-1];ctx.lineTo(last.x,h);ctx.lineTo(pts[0].x,h);ctx.closePath();
  const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'rgba(37,99,235,.20)');grad.addColorStop(1,'rgba(37,99,235,0)');
  ctx.fillStyle=grad;ctx.fill();
}
function pushHistory(key,value){history[key].push(pct(value));if(history[key].length>maxPoints)history[key].shift();}
function render(s) {
  latest=s;
  const cpu=pct(s.cpu.usage), ram=s.memory.total?pct(s.memory.used/s.memory.total*100):0;
  const disks=s.disks||[], avgDisk=disks.length?disks.reduce((a,d)=>a+pct(d.use),0)/disks.length:0;
  const gpu=(s.gpu||[]);
  pushHistory('cpu',cpu);pushHistory('ram',ram);
  setText('ov-cpu',cpu.toFixed(0));meter('ov-cpu-bar',cpu);setText('ov-cpu-name',s.cpuName||'处理器信息不可用');
  setText('ov-ram',ram.toFixed(0));meter('ov-ram-bar',ram);setText('ov-ram-detail',`${bytes(s.memory.used)} / ${bytes(s.memory.total)}`);
  setText('ov-disk',String(disks.length));meter('ov-disk-bar',avgDisk);setText('ov-disk-detail',disks.length?`平均占用 ${avgDisk.toFixed(0)}%`:'未检测到分区');
  setText('ov-gpu',gpu.length?gpu.map(g=>g.model).join(' / '):'未检测到显卡');
  setText('ov-gpu-vram',gpu.length?gpu.map(g=>g.vram?`显存 ${g.vram} MB`:'显存信息不可用').join(' · '):'显卡信息不可用');
  setText('ov-cpu-now',`${cpu.toFixed(0)}%`);setText('info-cpu',s.cpuName||'--');setText('info-os',s.os||'--');
  setText('info-temp',s.cpu.temperature==null?'暂不可用':`${s.cpu.temperature.toFixed(1)} °C`);
  setText('info-speed',s.cpu.speed?`${s.cpu.speed.toFixed(2)} GHz`:'暂不可用');
  setText('cpu-current',`${cpu.toFixed(1)}%`);setText('cpu-speed',s.cpu.speed?`${s.cpu.speed.toFixed(2)} GHz`:'暂不可用');
  setText('cpu-temp',s.cpu.temperature==null?'暂不可用':`${s.cpu.temperature.toFixed(1)} °C`);
  setText('cpu-cores-count',String((s.cpu.cores||[]).length||'--'));setText('cpu-model',s.cpuName||'--');
  $('core-grid').innerHTML=(s.cpu.cores||[]).map((v,i)=>`<div class="core"><div><span>逻辑处理器 ${i+1}</span><b>${pct(v).toFixed(0)}%</b></div><div class="line"><i style="width:${pct(v)}%"></i></div></div>`).join('')||'<p class="muted-note">核心负载暂不可用</p>';
  setText('ram-current',`${ram.toFixed(1)}%`);setText('ram-used',bytes(s.memory.used));setText('ram-available',bytes(s.memory.available));setText('ram-total',bytes(s.memory.total));
  $('disk-list').innerHTML=disks.map(d=>`<div class="disk-item"><div class="disk-heading"><b>${safeText(d.mount)}</b><span>${bytes(d.used)} / ${bytes(d.size)} · ${pct(d.use).toFixed(0)}%</span></div><div class="line"><i style="width:${pct(d.use)}%"></i></div></div>`).join('')||'<p class="muted-note">没有检测到磁盘分区</p>';
  setText('disk-read',rate(s.diskIO.read));setText('disk-write',rate(s.diskIO.write));
  const net=s.network||[], down=net.reduce((a,n)=>a+n.rx,0), up=net.reduce((a,n)=>a+n.tx,0);
  setText('net-down',rate(down));setText('net-up',rate(up));
  $('network-list').innerHTML=net.map(n=>`<div class="network-item"><b>${safeText(n.iface)}</b><span>↓ ${rate(n.rx)}</span><span>↑ ${rate(n.tx)}</span></div>`).join('')||'<p class="muted-note">没有活动的网络接口</p>';
  $('gpu-list').innerHTML=gpu.map(g=>`<div class="gpu-item"><b>${safeText(g.model)}</b><span>${safeText(g.vendor||'')}</span><span>${g.vram?`显存：${g.vram} MB`:'显存：不可用'}</span></div>`).join('')||'<p class="muted-note">未检测到显卡信息</p>';
  drawChart('overview-chart',history.cpu);drawChart('cpu-chart',history.cpu);drawChart('ram-chart',history.ram);
  setText('last-update',`上次更新：${new Date(s.timestamp).toLocaleTimeString()}`);
  setText('clock',new Date().toLocaleTimeString());
  const warnings=s.warnings||[];$('error-strip').hidden=!warnings.length;$('error-strip').textContent=warnings.join('；');
}
async function refresh(){
  try{const s=await window.monitor.getStats();if(!s.ok)throw new Error(s.error);render(s);}
  catch(e){$('error-strip').hidden=false;$('error-strip').textContent=`数据读取失败：${e.message}`;}
}
document.querySelectorAll('.nav').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b===btn));
  document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===`page-${btn.dataset.page}`));
  const name=titles[btn.dataset.page];setText('crumb',name);setText('page-title',name==='overview'?'性能概览':`${name} 性能`);
  if(latest){drawChart('overview-chart',history.cpu);drawChart('cpu-chart',history.cpu);drawChart('ram-chart',history.ram);}
}));
window.addEventListener('resize',()=>{if(latest){drawChart('overview-chart',history.cpu);drawChart('cpu-chart',history.cpu);drawChart('ram-chart',history.ram);}});
refresh();setInterval(refresh,2000);
