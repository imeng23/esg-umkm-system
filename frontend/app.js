/* ESG UMKM - frontend sederhana. API mengambil data dari backend Express. */
const cfg = window.APP_CONFIG || {};
const supabaseClient = (window.supabase && cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("PROJECT-ID"))
  ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY) : null;
const API = cfg.API_BASE_URL || "http://localhost:3000/api";
const sampleTransactions = [
  {id:"s1",transaction_date:"2026-10-02",description:"Penjualan tunai",category:"Penjualan",type:"income",amount:3000000},
  {id:"s2",transaction_date:"2026-10-05",description:"Pembelian bahan baku",category:"Bahan baku",type:"expense",amount:1200000},
  {id:"s3",transaction_date:"2026-10-10",description:"Gaji pekerja",category:"Gaji",type:"expense",amount:800000},
  {id:"s4",transaction_date:"2026-10-15",description:"Penjualan tunai",category:"Penjualan",type:"income",amount:2500000},
  {id:"s5",transaction_date:"2026-10-20",description:"Pembayaran listrik",category:"Listrik",type:"expense",amount:300000},
  {id:"s6",transaction_date:"2026-10-28",description:"Penjualan tunai",category:"Penjualan",type:"income",amount:1500000}
];
const esgData = [{month:"Mei",score:48},{month:"Jun",score:55},{month:"Jul",score:66},{month:"Agu",score:70},{month:"Sep",score:58},{month:"Okt",score:41}];
let transactions = [...sampleTransactions], rewardBalance = 300, currentReport = "income";
const $ = s => document.querySelector(s);
const money = n => "Rp" + Number(n || 0).toLocaleString("id-ID");
const fmtDate = d => new Date(d+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"});
function notify(msg, error=false){const el=$("#notice");el.textContent=msg;el.className="notice"+(error?" error":"");setTimeout(()=>el.classList.add("hidden"),3500)}
async function api(path, options={}) {
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  try { const r=await fetch(API+path,{...options,headers}); if(!r.ok) throw new Error((await r.json()).error||"Permintaan gagal"); return await r.json(); }
  catch(e){ throw e; }
}
async function loadData(){
  try {
    const data=await api("/transactions");
    if(Array.isArray(data) && data.length) transactions=data;
    const reward=await api("/rewards");
    if(reward && typeof reward.balance==="number") rewardBalance=reward.balance;
  } catch(e) { /* Data contoh tetap tampil jika backend belum dijalankan. */ }
  renderAll();
}
function go(page){
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===page));
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  window.scrollTo({top:0,behavior:"smooth"});
}
document.addEventListener("click",e=>{
  const nav=e.target.closest("[data-page]"); if(nav){e.preventDefault();go(nav.dataset.page);}
  const jump=e.target.closest("[data-goto]"); if(jump) go(jump.dataset.goto);
});
function totals(){return transactions.reduce((a,t)=>{a[t.type]+=Number(t.amount);return a;},{income:0,expense:0})}
function category(score){return score<25?"Poor":score<45?"Partial":score<65?"Good":score<85?"Excellent":"Outstanding"}
function points(score){return score<45?0:score<65?50:score<85?75:100}
function renderMetrics(target,items){$(target).innerHTML=items.map(x=>`<article class="card"><div class="metric-label">${x.label}</div><div class="metric-value">${x.value}</div><div class="metric-note">${x.note||""}</div></article>`).join("")}
function renderChart(target){
  $(target).innerHTML=esgData.map(d=>`<div class="bar-item"><span class="bar-value">${d.score}</span><div class="bar ${d.month==="Okt"?"current":""}" style="height:${d.score}%"></div><span class="bar-label">${d.month}</span></div>`).join("");
}
function renderTransactions(){
  const t=totals();
  $("#transactions-table").innerHTML=transactions.slice().sort((a,b)=>a.transaction_date.localeCompare(b.transaction_date)).map(x=>`<tr><td>${fmtDate(x.transaction_date)}</td><td>${escapeHtml(x.description)}</td><td>${escapeHtml(x.category)}</td><td><span class="${x.type==="income"?"type-income":"type-expense"}">${x.type==="income"?"Pemasukan":"Pengeluaran"}</span></td><td class="right"><b>${money(x.amount)}</b></td></tr>`).join("") || '<tr><td colspan="5">Belum ada transaksi.</td></tr>';
  renderMetrics("#transaction-totals",[{label:"Total pemasukan",value:money(t.income)},{label:"Total pengeluaran",value:money(t.expense)},{label:"Selisih bulan ini",value:money(t.income-t.expense)}]);
}
function journalRows(){
  return transactions.flatMap(t=>{
    const income=t.type==="income";
    const debit=income?"Kas":expenseAccount(t.category);
    const credit=income?"Pendapatan Penjualan":"Kas";
    return [{date:t.transaction_date,account:debit,description:t.description,debit:Number(t.amount),credit:0},{date:t.transaction_date,account:credit,description:"",debit:0,credit:Number(t.amount)}];
  }).sort((a,b)=>a.date.localeCompare(b.date));
}
function expenseAccount(cat){const c=(cat||"").toLowerCase();if(c.includes("bahan"))return "Beban Bahan Baku";if(c.includes("gaji"))return "Beban Gaji";if(c.includes("listrik"))return "Beban Listrik";return "Beban "+(cat||"Lain-lain")}
function renderJournal(){
  const rows=journalRows(),d=rows.reduce((s,r)=>s+r.debit,0),k=rows.reduce((s,r)=>s+r.credit,0);
  $("#journal-table").innerHTML=rows.map(r=>`<tr><td>${fmtDate(r.date)}</td><td>${r.account}</td><td>${escapeHtml(r.description)}</td><td class="right">${r.debit?money(r.debit):""}</td><td class="right">${r.credit?money(r.credit):""}</td></tr>`).join("");
  $("#journal-total").innerHTML=`<tr><th colspan="3">Total</th><th class="right">${money(d)}</th><th class="right">${money(k)}</th></tr>`;
}
function renderReport(){
  const t=totals(),profit=t.income-t.expense;
  let html="";
  if(currentReport==="income") html=`<article class="card"><h2>Laporan Laba Rugi</h2>${reportLine("Pendapatan penjualan",t.income)}${reportLine("Total beban",t.expense,true)}${reportLine("Laba bersih",profit,false,true)}</article><article class="card"><h2>Ringkasan</h2>${reportLine("Total pemasukan",t.income)}${reportLine("Total pengeluaran",t.expense)}${reportLine("Laba bersih",profit,false,true)}</article>`;
  if(currentReport==="position") html=`<article class="card"><h2>Laporan Posisi Keuangan</h2>${reportLine("Kas",profit)}${reportLine("Total aset",profit,false,true)}${reportLine("Laba ditahan",profit)}${reportLine("Total ekuitas",profit,false,true)}<p class="muted">Contoh sederhana ini belum memuat modal awal, piutang, persediaan, dan utang.</p></article><article class="card"><h2>Catatan</h2><p>Posisi kas dihitung dari selisih pemasukan dan pengeluaran transaksi yang dimasukkan. Lengkapi modal awal dan akun lain untuk laporan neraca yang lebih akurat.</p></article>`;
  if(currentReport==="cash") html=`<article class="card"><h2>Laporan Arus Kas</h2>${reportLine("Kas masuk",t.income)}${reportLine("Kas keluar",t.expense,true)}${reportLine("Kenaikan kas bersih",profit,false,true)}</article><article class="card"><h2>Ringkasan kas</h2><div class="metric-value">${money(profit)}</div><p class="muted">Arus kas bersih dari transaksi yang dicatat.</p></article>`;
  $("#report-content").innerHTML=html;
}
function reportLine(label,value,negative=false,bold=false){return `<div class="report-line" style="display:flex;justify-content:space-between;padding:13px 0;border-bottom:1px solid var(--line);${bold?"font-weight:800;color:var(--green-dark)":""}"><span>${label}</span><span>${negative?"(":""}${money(value)}${negative?")":""}</span></div>`}
function renderESG(){
  const score=41,prev=58,delta=score-prev;
  $("#esg-score").innerHTML=`${score}<span>/100</span>`;$("#esg-category").textContent=category(score);
  $("#esg-comparison").textContent=`Bulan lalu: ${prev} (${category(prev)}). Turun ${Math.abs(delta)} poin. Naik ke kategori Good dibutuhkan minimal 45.`;
  $("#esg-alert").innerHTML=`<div class="alert"><strong>Nilai ESG turun ${Math.abs(delta)} poin dari bulan lalu (${prev} menjadi ${score}).</strong>Nilai Anda berada di bawah standar minimal Good (45). Lihat rekomendasi perbaikan.</div>`;
  $("#dashboard-alert").innerHTML=`<div class="alert"><strong>Nilai ESG turun dari ${prev} menjadi ${score}.</strong>Nilai di bawah standar minimal Good (45). Poin bulan ini tidak diperoleh.</div>`;
  renderChart("#mini-chart");renderChart("#large-chart");
}
function renderRewards(){
  const score=41;
  renderMetrics("#reward-summary",[{label:"Saldo poin",value:rewardBalance,note:`setara ${money(rewardBalance*1000)}`},{label:"Poin Oktober 2026",value:points(score),note:"Nilai 41, di bawah Good"},{label:"Jika Outstanding 12 bulan",value:"1.200",note:"setara Rp1.200.000"}]);
  $("#reward-alert").innerHTML='<div class="alert"><strong>Nilai ESG Anda turun bulan ini.</strong>Karena nilai di bawah Good, tidak ada poin untuk Oktober.</div>';
  $("#reward-history").innerHTML=esgData.map(d=>`<tr><td>${d.month}</td><td>${d.score}</td><td><span class="pill ${d.score<45?"warning":"success"}">${category(d.score)}</span></td><td class="right">${points(d.score)?"+":""}${points(d.score)}</td></tr>`).join("");
  $("#redeem-value").textContent=`Nilai ${money(Number($("#redeem-points").value||0)*1000)} · Sisa saldo ${rewardBalance} poin`;
}
function renderAll(){renderMetrics("#dashboard-cards",[{label:"Nilai ESG Oktober",value:"41/100",note:"Partial"},{label:"Saldo poin reward",value:rewardBalance,note:`setara ${money(rewardBalance*1000)}`},{label:"Perubahan dari bulan lalu",value:"−17",note:"September: 58 (Good)"}]);renderTransactions();renderJournal();renderReport();renderESG();renderRewards()}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
document.querySelectorAll(".segmented button").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".segmented button").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");$("#tx-type").value=b.dataset.type;}));
$("#transaction-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const item={transaction_date:$("#tx-date").value,type:$("#tx-type").value,category:$("#tx-category").value.trim(),description:$("#tx-description").value.trim(),amount:Number($("#tx-amount").value)};
  if(!item.amount||item.amount<1)return notify("Jumlah transaksi harus lebih dari 0.",true);
  try{const saved=await api("/transactions",{method:"POST",body:JSON.stringify(item)});transactions.push(saved);notify("Transaksi berhasil disimpan ke database.");}
  catch(err){item.id="local-"+Date.now();transactions.push(item);notify("Backend belum tersambung. Transaksi disimpan sementara di tampilan ini.",true);}
  e.target.reset();$("#tx-date").value="2026-10-28";renderAll();
});
$("#refresh-accounting").addEventListener("click",()=>{renderJournal();renderReport();go("jurnal");notify("Jurnal umum berhasil dibuat dari transaksi saat ini.")});
$("#make-report").addEventListener("click",()=>{renderReport();go("laporan");notify("Membuka laporan keuangan berdasarkan transaksi saat ini.")});
document.querySelectorAll("[data-report]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-report]").forEach(x=>x.classList.toggle("active",x===b));currentReport=b.dataset.report;renderReport()}));
document.querySelectorAll("[data-edu]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-edu]").forEach(x=>x.classList.toggle("active",x===b));$("#learning-panel").classList.toggle("hidden",b.dataset.edu!=="learning");$("#information-panel").classList.toggle("hidden",b.dataset.edu!=="information")}));
$("#redeem-points").addEventListener("input",()=>$("#redeem-value").textContent=`Nilai ${money(Number($("#redeem-points").value||0)*1000)} · Sisa saldo ${rewardBalance} poin`);
$("#redeem-form").addEventListener("submit",async e=>{e.preventDefault();const amount=Number($("#redeem-points").value);if(amount<1||amount>rewardBalance)return notify("Jumlah poin tidak valid atau saldo tidak mencukupi.",true);try{await api("/rewards/redeem",{method:"POST",body:JSON.stringify({points:amount,method:"voucher"})});}catch(err){return notify("Penukaran membutuhkan koneksi backend dan database.",true)}rewardBalance-=amount;renderAll();notify("Penukaran poin berhasil.");});
$("#cashout").addEventListener("click",()=>notify("Fitur pencairan akhir tahun memerlukan verifikasi admin."));
function downloadCSV(name,rows){const csv=rows.map(r=>r.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
$("#download-journal").addEventListener("click",()=>downloadCSV("jurnal-umum.csv",[["Tanggal","Akun","Keterangan","Debit","Kredit"],...journalRows().map(r=>[r.date,r.account,r.description,r.debit,r.credit])]));
$("#download-report").addEventListener("click",()=>{const t=totals();downloadCSV("laporan-keuangan.csv",[["Akun","Jumlah"],["Pendapatan",t.income],["Pengeluaran",t.expense],["Laba bersih",t.income-t.expense]])});
renderAll();loadData();
