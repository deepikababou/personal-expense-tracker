const STORAGE_KEY = "spendwise_transactions_v1";
const categories = {
  expense: ["Food & Dining", "Shopping", "Transport", "Bills & Utilities", "Health", "Entertainment", "Education", "Travel", "Other"],
  income: ["Salary", "Freelance", "Business", "Investment", "Gift", "Other"]
};
const categoryIcons = {
  "Food & Dining":"☕","Shopping":"🛍️","Transport":"🚗","Bills & Utilities":"⚡","Health":"✚",
  "Entertainment":"♫","Education":"📚","Travel":"✈️","Salary":"▣","Freelance":"⌘","Business":"▤",
  "Investment":"↗","Gift":"♡","Other":"◈"
};
const chartColors = ["#238b66","#7bb99a","#e7b969","#8298d4","#df8b7c","#9b83bd","#7db8c4","#b3bd82","#d49bba"];
const $ = (id) => document.getElementById(id);
let transactions = loadTransactions();

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch { return []; }
}
function saveTransactions() { localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }
function money(value) {
  return new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:2}).format(value || 0);
}
function dateOnly(date) { return new Date(date + "T00:00:00"); }
function prettyDate(date) { return dateOnly(date).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}); }
function currentMonthItems() {
  const now = new Date();
  return transactions.filter(t => {
    const d = dateOnly(t.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
}
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2300);
}
function updateCategoryOptions() {
  const type = document.querySelector('input[name="type"]:checked').value;
  $("category-input").innerHTML = categories[type].map(c => `<option value="${c}">${c}</option>`).join("");
}
function openModal() {
  $("modal-backdrop").classList.add("show");
  $("modal-backdrop").setAttribute("aria-hidden","false");
  $("date-input").value = new Date().toISOString().slice(0,10);
  updateCategoryOptions();
  $("title-input").focus();
}
function closeModal() {
  $("modal-backdrop").classList.remove("show");
  $("modal-backdrop").setAttribute("aria-hidden","true");
  $("transaction-form").reset();
  updateCategoryOptions();
}
function updateSummary() {
  const income = transactions.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
  const expenses = transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
  const monthExpenses = currentMonthItems().filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
  $("balance-value").textContent = money(income-expenses);
  $("income-value").textContent = money(income);
  $("expense-value").textContent = money(expenses);
  $("month-expense-value").textContent = money(monthExpenses);
  $("month-label").textContent = new Date().toLocaleDateString("en-IN",{month:"long",year:"numeric"})+" expenses";
}
function renderTransactions() {
  const query = $("search-input").value.trim().toLowerCase();
  const type = $("type-filter").value;
  const filtered = [...transactions].sort((a,b)=>b.date.localeCompare(a.date) || b.createdAt-a.createdAt)
    .filter(t=>(type==="all"||t.type===type) && (t.title.toLowerCase().includes(query)||t.category.toLowerCase().includes(query)));
  $("transaction-list").innerHTML = filtered.map(t => `
    <tr>
      <td><div class="transaction-name"><span class="transaction-icon">${categoryIcons[t.category]||"◈"}</span>${escapeHTML(t.title)}</div></td>
      <td><span class="category-pill">${escapeHTML(t.category)}</span></td>
      <td>${prettyDate(t.date)}</td>
      <td class="${t.type==="income"?"type-income":"type-expense"}">${t.type==="income"?"Income":"Expense"}</td>
      <td class="amount-cell">${t.type==="income"?"+":"−"} ${money(t.amount)}</td>
      <td><button class="delete-btn" data-delete="${t.id}" title="Delete transaction" aria-label="Delete ${escapeHTML(t.title)}">×</button></td>
    </tr>`).join("");
  $("empty-state").style.display = filtered.length ? "none" : "block";
  $("transaction-list").parentElement.style.display = filtered.length ? "table" : "none";
  $("transaction-count").textContent = transactions.length;
  $("average-expense").textContent = money((transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0))/(transactions.filter(t=>t.type==="expense").length||1));
  const latest = [...transactions].sort((a,b)=>b.date.localeCompare(a.date))[0];
  $("latest-date").textContent = latest ? prettyDate(latest.date) : "—";
}
function renderInsight() {
  const expenses = transactions.filter(t=>t.type==="expense");
  const totals = {};
  expenses.forEach(t=>totals[t.category]=(totals[t.category]||0)+t.amount);
  const top = Object.entries(totals).sort((a,b)=>b[1]-a[1])[0];
  $("top-category").textContent = top ? top[0] : "No data yet";
  $("top-category-note").textContent = top ? `${money(top[1])} spent in this category` : "Your top expense category will appear here.";
}
function renderChart() {
  const canvas = $("spending-chart");
  const ctx = canvas.getContext("2d");
  const period = $("chart-period").value;
  let expenses = transactions.filter(t=>t.type==="expense");
  if(period==="month") expenses = expenses.filter(t=>currentMonthItems().some(m=>m.id===t.id));
  const totals = {};
  expenses.forEach(t=>totals[t.category]=(totals[t.category]||0)+t.amount);
  const entries = Object.entries(totals).sort((a,b)=>b[1]-a[1]);
  const total = entries.reduce((s,e)=>s+e[1],0);
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio||1;
  canvas.width = Math.max(1,rect.width*dpr); canvas.height = Math.max(1,rect.height*dpr);
  ctx.scale(dpr,dpr);
  const w=rect.width,h=rect.height,cx=w/2,cy=h/2,r=Math.min(70,h/2-8),inner=r*.68;
  ctx.clearRect(0,0,w,h);
  if(!entries.length || !total){
    ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.strokeStyle="#edf2ef";ctx.lineWidth=17;ctx.stroke();
    $("chart-empty").style.display="flex";$("chart-legend").innerHTML="";return;
  }
  $("chart-empty").style.display="none";
  let start=-Math.PI/2;
  entries.forEach((entry,i)=>{
    const angle=entry[1]/total*Math.PI*2;
    ctx.beginPath();ctx.arc(cx,cy,r,start,start+angle-.025);ctx.strokeStyle=chartColors[i%chartColors.length];ctx.lineWidth=17;ctx.lineCap="round";ctx.stroke();start+=angle;
  });
  ctx.textAlign="center";ctx.fillStyle="#23372c";ctx.font="700 17px Manrope";ctx.fillText(money(total).replace("₹","₹"),cx,cy+1);
  ctx.fillStyle="#96a29a";ctx.font="10px DM Sans";ctx.fillText("TOTAL SPENT",cx,cy+17);
  $("chart-legend").innerHTML=entries.slice(0,6).map((e,i)=>`<span class="legend-item"><i class="legend-dot" style="background:${chartColors[i%chartColors.length]}"></i>${escapeHTML(e[0])}</span>`).join("");
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function renderAll(){updateSummary();renderTransactions();renderInsight();renderChart();}
function addTransaction(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const title = String(form.get("title")).trim();
  const amount = Number(form.get("amount"));
  const date = String(form.get("date"));
  if(!title || !Number.isFinite(amount) || amount<=0 || !date){showToast("Please enter valid transaction details.");return;}
  transactions.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),title,amount,type:String(form.get("type")),category:String(form.get("category")),date,createdAt:Date.now()});
  saveTransactions();closeModal();renderAll();showToast("Transaction added successfully.");
}
function deleteTransaction(id) {
  const item=transactions.find(t=>t.id===id);
  if(!item || !confirm(`Delete "${item.title}"?`)) return;
  transactions=transactions.filter(t=>t.id!==id);saveTransactions();renderAll();showToast("Transaction deleted.");
}
function exportCSV() {
  if(!transactions.length){showToast("No transactions to export yet.");return;}
  const rows=[["Title","Amount (INR)","Type","Category","Date"],...transactions.map(t=>[t.title,t.amount,t.type,t.category,t.date])];
  const csv=rows.map(row=>row.map(value=>`"${String(value).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="spendwise-transactions.csv";a.click();URL.revokeObjectURL(url);showToast("CSV export downloaded.");
}
$("open-modal-btn").addEventListener("click",openModal);
$("empty-add-btn").addEventListener("click",openModal);
$("close-modal-btn").addEventListener("click",closeModal);
$("cancel-btn").addEventListener("click",closeModal);
$("modal-backdrop").addEventListener("click",e=>{if(e.target===$("modal-backdrop"))closeModal();});
$("transaction-form").addEventListener("submit",addTransaction);
document.querySelectorAll('input[name="type"]').forEach(r=>r.addEventListener("change",updateCategoryOptions));
$("search-input").addEventListener("input",renderTransactions);
$("type-filter").addEventListener("change",renderTransactions);
$("chart-period").addEventListener("change",renderChart);
$("transaction-list").addEventListener("click",e=>{const btn=e.target.closest("[data-delete]");if(btn)deleteTransaction(btn.dataset.delete);});
$("export-btn").addEventListener("click",exportCSV);
window.addEventListener("resize",renderChart);
$("today-label").textContent=new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"}).toUpperCase();
updateCategoryOptions();renderAll();
