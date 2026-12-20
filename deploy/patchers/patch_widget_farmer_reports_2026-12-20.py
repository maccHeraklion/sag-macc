# -*- coding: utf-8 -*-
# Patcher widget sagMain (20/12/2026): T-FARMER-REPORT-01 — κουμπιά «🔍 Βρήκα προσβολή» (κάρτα κάθε ασθένειας/εχθρού)
# και «💧 Πότισα» (κάρτα Άρδευση). Στέλνουν από το ήδη ρυθμισμένο κανάλι inspection_declaration με result
# 'found'/'irrigated' ΧΩΡΙΣ target_pathogens (ο παλιός πυρήνας τα προσπερνά). Το ημερολόγιο δείχνει 🔍/🚿 με αναίρεση 7 ημερών.
# Όλα-ή-τίποτα, κάθε άγκυρα ΑΚΡΙΒΩΣ μία φορά· το αρχείο μένει LF χωρίς BOM.
# Χρήση: python deploy/patchers/patch_widget_farmer_reports_2026-12-20.py   (από τη ρίζα του αποθετηρίου)
import io, subprocess
P = "_dist-sagMain/index-7cbd9a4e.js"
raw = io.open(P, "rb").read()
assert not raw.startswith(b"\xef\xbb\xbf") and b"\r" not in raw, "BOM ή CR"
s = raw.decode("utf-8")
assert "T-FARMER-REPORT-01" not in s, "ήδη εφαρμοσμένο"

def sub(a, b, label):
    global s
    n = s.count(a)
    assert n == 1, "%s: βρέθηκε %d φορές" % (label, n)
    s = s.replace(a, b)

# 1 · φορτίο αποστολής
sub('Vv=n==="spray"?JSON.stringify(R):JSON.stringify({result:"inspected_clean",target_pathogens:[c]})',
    'Vv=n==="spray"?JSON.stringify(R):n==="found"?JSON.stringify({result:"found",found_pathogens:[c],level:(f&&f.level==="many")?"many":"few"}):n==="irrigated"?JSON.stringify({result:"irrigated",hours:f&&f.hours,liters:f&&f.liters,irrigation_date:f&&f.date}):JSON.stringify({result:"inspected_clean",target_pathogens:[c]})/*T-FARMER-REPORT-01*/',
    "φορτίο")

# 2 · κατάσταση επιπέδου προσβολής στο παράθυρο δήλωσης
sub('[Ph,Pd]=l.useState(""),w=(m,o,v)=>{r&&(D(""),N(""),Pd(""),T({kind:m,key:o,name:v}))}',
    '[Ph,Pd]=l.useState(""),[Lv,SLv]=l.useState("few"),w=(m,o,v)=>{r&&(D(""),N(""),Pd(""),SLv("few"),T({kind:m,key:o,name:v}))}',
    "κατάσταση")

# 3 · υποβολή και μήνυμα επιτυχίας
sub(':void 0),sagPendAdd(o,m),_(M=>({...M,[o]:m==="spray"?',
    ':m==="found"?{level:Lv}:void 0),m!=="found"&&sagPendAdd(o,m),_(M=>({...M,[o]:m==="found"?"✅ Η προσβολή καταγράφηκε. Θα φανεί στο Καλλιεργητικό Ημερολόγιο στην επόμενη ενημέρωση (έως 1 ώρα). Η καταγραφή δεν αλλάζει τις εκτιμήσεις κινδύνου· μας βοηθά να τις ελέγχουμε με ό,τι βλέπετε στον αγρό. Για την αντιμετώπιση μιλήστε με τον γεωπόνο σας.":m==="spray"?',
    "υποβολή")

# 4 · κουμπί «Βρήκα προσβολή»
sub('children:"👁️ Επιθεώρησα — καθαρό"}),',
    'children:"👁️ Επιθεώρησα — καθαρό"}),e.jsx("button",{type:"button",className:"ag-irrig-btn",style:{width:"auto",padding:"8px 14px",fontSize:".85rem",background:"#c2410c"},onClick:()=>w("found",m.p.key,m.p.name),children:"🔍 Βρήκα προσβολή"}),',
    "κουμπί προσβολής")

# 5 · κείμενο επιβεβαίωσης + επιλογή έντασης
sub('":"Θέλετε να καταχωρήσετε «επιθεώρηση — καθαρό»;',
    '":b.kind==="found"?"Θέλετε να καταγράψετε ότι βρήκατε συμπτώματα ή έντομα αυτού του προβλήματος στον αγρό; Η καταγραφή μπαίνει στο Καλλιεργητικό Ημερολόγιο και μας βοηθά να συγκρίνουμε τις εκτιμήσεις με ό,τι βλέπετε. Δεν αλλάζει τις μετρήσεις κινδύνου και δεν δηλώνει ψεκασμό.":"Θέλετε να καταχωρήσετε «επιθεώρηση — καθαρό»;',
    "κείμενο")
sub('b.kind==="spray"&&e.jsxs("div",{style:{marginTop:14,',
    'b.kind==="found"&&e.jsxs("label",{style:{display:"flex",flexDirection:"column",gap:4,fontSize:".9rem",fontWeight:600,marginTop:14},children:["Πόση προσβολή είδατε;",e.jsxs("select",{value:Lv,onChange:m=>SLv(m.target.value==="many"?"many":"few"),style:{padding:"10px 12px",borderRadius:8,border:"1px solid #cbd5e1",fontSize:"1rem",minHeight:44,boxSizing:"border-box",background:"#fff"},children:[e.jsx("option",{value:"few",children:"Λίγα συμπτώματα ή λίγα φυτά"}),e.jsx("option",{value:"many",children:"Πολλά συμπτώματα ή πολλά φυτά"})]})]}),b.kind==="spray"&&e.jsxs("div",{style:{marginTop:14,',
    "ένταση")

# 6 · βοηθητικά ημερολογίου (επίπεδο αρχείου)
sub(',sagPendAdd=(k,kind)=>{',
    r''',sagJl=ev=>{/*T-FARMER-REPORT-01*/if(!ev)return"";if(ev.k==="f")return"🔍 Βρέθηκε προσβολή"+(ev.l==="many"?" — πολλά συμπτώματα":" — λίγα συμπτώματα");let x="🚿 Πότισμα";try{if(typeof ev.d=="string"&&/^\d{4}-\d{2}-\d{2}$/.test(ev.d))x+=" "+ev.d.slice(8,10)+"/"+ev.d.slice(5,7)}catch{}const h=Number(ev.h),L=Number(ev.L);Number.isFinite(h)&&h>0&&(x+=" · "+String(h).replace(".",",")+(h===1?" ώρα":" ώρες"));Number.isFinite(L)&&L>0&&(x+=" · "+L.toLocaleString("el-GR")+" λίτρα");return x},sagAthDay=o=>{try{return new Date(Date.now()-o*864e5).toLocaleDateString("sv-SE",{timeZone:"Europe/Athens"})}catch{return new Date(Date.now()-o*864e5).toISOString().slice(0,10)}},SagIrrMsg=m=>{try{window.dispatchEvent(new CustomEvent("sag-irr-msg",{detail:m}))}catch{}},SagIrrBtn=()=>{const[ms,sMs]=l.useState("");l.useEffect(()=>{const hd=ev=>sMs(String(ev&&ev.detail||""));window.addEventListener("sag-irr-msg",hd);return()=>window.removeEventListener("sag-irr-msg",hd)},[]);const st=ev=>{ev&&ev.stopPropagation&&ev.stopPropagation()};return e.jsxs("div",{onClick:st,style:{marginTop:8,cursor:"default"},children:[e.jsx("button",{type:"button",className:"ag-irrig-btn",style:{width:"auto",padding:"6px 12px",fontSize:".82rem"},onClick:ev=>{st(ev);sMs("");try{window.dispatchEvent(new CustomEvent("sag-irr-open"))}catch{}},children:"💧 Πότισα"}),ms?e.jsx("div",{style:{marginTop:6,padding:"6px 10px",borderRadius:8,fontSize:".8rem",fontWeight:700,background:ms.indexOf("⚠️")===0?"#fdecea":"#e7f6ec",border:ms.indexOf("⚠️")===0?"1px solid #f5c6c0":"1px solid #b7e2c5",color:ms.indexOf("⚠️")===0?"#a13c2f":"#1e7a44"},children:ms}):null]})},SagIrrDecl=({onDeclare:od})=>{const[op,sOp]=l.useState(!1),[hh,sHh]=l.useState(""),[ll,sLl]=l.useState(""),[dd,sDd]=l.useState(""),[bz,sBz]=l.useState(!1);l.useEffect(()=>{const hd=()=>{sHh("");sLl("");sDd(sagAthDay(0));sOp(!0)};window.addEventListener("sag-irr-open",hd);return()=>window.removeEventListener("sag-irr-open",hd)},[]);if(typeof od!="function"||!op)return null;const st=ev=>{ev&&ev.stopPropagation&&ev.stopPropagation()},cls=ev=>{st(ev);sOp(!1)},go=async ev=>{st(ev);if(bz)return;const hv=Number(String(hh).replace(",",".")),lv=Number(String(ll).replace(/[.\s]/g,"").replace(",",".")),hx=String(hh).trim()!==""&&Number.isFinite(hv)&&hv>0&&hv<=48?Math.round(hv*10)/10:void 0,lx=String(ll).trim()!==""&&Number.isFinite(lv)&&lv>0&&lv<=1e7?Math.round(lv):void 0,dx=/^\d{4}-\d{2}-\d{2}$/.test(dd)&&dd<=sagAthDay(0)&&dd>=sagAthDay(6)?dd:sagAthDay(0);sBz(!0);try{await od("irrigated",null,{hours:hx,liters:lx,date:dx});sOp(!1);SagIrrMsg("✅ Το πότισμα καταγράφηκε. Θα φανεί στο Καλλιεργητικό Ημερολόγιο στην επόμενη ενημέρωση (έως 1 ώρα).")}catch(ce){sOp(!1);SagIrrMsg("⚠️ Η καταγραφή ΔΕΝ στάλθηκε — "+String((ce&&ce.message)||"άγνωστο σφάλμα")+". Δοκιμάστε ξανά.")}finally{sBz(!1)}},inp={padding:"10px 12px",borderRadius:8,border:"1px solid #cbd5e1",fontSize:"1rem",minHeight:44,boxSizing:"border-box"},lab={display:"flex",flexDirection:"column",gap:4,fontSize:".9rem",fontWeight:600};return e.jsx("div",{className:"ag-modal-backdrop confirmation",onClick:cls,children:e.jsxs("div",{className:"ag-modal-content confirmation ag-irrig-modal",onClick:st,children:[e.jsxs("div",{className:"ag-modal-header ag-irrig-header",children:[e.jsxs("div",{children:[e.jsx("h2",{children:"Καταγραφή ποτίσματος"}),e.jsx("div",{className:"ag-modal-subtitle",children:"Πότισμα που κάνατε εσείς"})]}),e.jsx("button",{className:"ag-modal-close ag-modal-close-topright",type:"button",onClick:cls,"aria-label":"Κλείσιμο",children:"✕"})]}),e.jsxs("div",{className:"ag-modal-body ag-irrig-body",children:[e.jsx("p",{style:{margin:0},children:"Καταγράψτε ένα πότισμα που κάνατε εσείς, με το χέρι ή με δικό σας χρονοδιακόπτη. Μπαίνει στο Καλλιεργητικό Ημερολόγιο και μας βοηθά να ελέγχουμε τις συστάσεις άρδευσης. Δεν αλλάζει τις συστάσεις και δεν στέλνει εντολή σε βάνες."}),e.jsxs("div",{style:{marginTop:14,display:"flex",flexDirection:"column",gap:10},children:[e.jsxs("label",{style:lab,children:["Ημέρα ποτίσματος",e.jsx("input",{type:"date",value:dd,min:sagAthDay(6),max:sagAthDay(0),onChange:ev=>sDd(ev.target.value),style:inp})]}),e.jsxs("label",{style:lab,children:["Πόσες ώρες πότισε (προαιρετικό)",e.jsx("input",{type:"number",inputMode:"decimal",min:.1,max:48,step:.1,value:hh,onChange:ev=>sHh(ev.target.value),placeholder:"π.χ. 2",style:inp})]}),e.jsxs("label",{style:lab,children:["Πόσα λίτρα, αν τα ξέρετε (προαιρετικό)",e.jsx("input",{type:"number",inputMode:"numeric",min:1,max:1e7,step:1,value:ll,onChange:ev=>sLl(ev.target.value),placeholder:"π.χ. 8000",style:inp})]})]})]}),e.jsxs("div",{className:"ag-irrig-meters",style:{display:"flex",justifyContent:"flex-end",gap:"0.5rem"},children:[e.jsx("button",{type:"button",className:"ag-irrig-btn close",onClick:cls,children:"Ακύρωση"}),e.jsx("button",{type:"button",className:"ag-irrig-btn",onClick:go,disabled:bz,children:bz?"Αποστολή…":"Καταγραφή"})]})]})})},sagPendAdd=(k,kind)=>{''',
    "βοηθητικά")

# 7 · κουμπί «Πότισα» στην κάρτα Άρδευση
sub('sagZonesCard(e,re)]})',
    'sagZonesCard(e,re),e.jsx(SagIrrBtn,{})]})',
    "κάρτα άρδευσης")
sub('onDeclare:Ds,onClose:be}),',
    'onDeclare:Ds,onClose:be}),e.jsx(SagIrrDecl,{onDeclare:Ds}),',
    "παράθυρο ποτίσματος")

# 8 · ετικέτες ημερολογίου (κάρτα + πλήρες ημερολόγιο)
sub('lab:ev.k==="s"?"🛡️ Ψεκασμός"+(ev.p?" · "+ev.p:""):ev.k==="i"?"👁️ Επιθεώρηση — καθαρό":"💧 "+(ev.x||"Εντολή άρδευσης")',
    'lab:ev.k==="s"?"🛡️ Ψεκασμός"+(ev.p?" · "+ev.p:""):ev.k==="i"?"👁️ Επιθεώρηση — καθαρό":ev.k==="f"||ev.k==="w"?sagJl(ev):"💧 "+(ev.x||"Εντολή άρδευσης")',
    "ετικέτα κάρτας")
sub('(ev9.k==="s"?"🛡️ Ψεκασμός"+(ev9.p?" · "+ev9.p:""):ev9.k==="i"?"👁️ Επιθεώρηση — καθαρό":"💧 "+(ev9.x||"Εντολή άρδευσης"))',
    '(ev9.k==="s"?"🛡️ Ψεκασμός"+(ev9.p?" · "+ev9.p:""):ev9.k==="i"?"👁️ Επιθεώρηση — καθαρό":ev9.k==="f"||ev9.k==="w"?sagJl(ev9):"💧 "+(ev9.x||"Εντολή άρδευσης"))',
    "ετικέτα ημερολογίου")
sub('Σύμβολα: 🛡️ ψεκασμός · 👁️ επιθεώρηση · 💧 εντολή άρδευσης · 📝 χειροκίνητη καταγραφή. Ψεκασμός και επιθεώρηση αναιρούνται έως 7 ημέρες· η εντολή άρδευσης όχι — το νερό έτρεξε πραγματικά.',
    'Σύμβολα: 🛡️ ψεκασμός · 👁️ επιθεώρηση · 🔍 προσβολή που βρήκατε · 🚿 πότισμα που καταγράψατε · 💧 εντολή άρδευσης · 📝 χειροκίνητη καταγραφή. Οι δηλώσεις σας αναιρούνται έως 7 ημέρες· η εντολή άρδευσης όχι — το νερό έτρεξε πραγματικά.',
    "υπόμνημα")

# 9 · αναίρεση
sub('if(!_ev||(_ev.k!=="s"&&_ev.k!=="i"))return false;',
    'if(!_ev||["s","i","f","w"].indexOf(_ev.k)<0)return false;',
    "αναίρεση είδος")
sub('const _lab=_k8==="s"?"τον ψεκασμό":"την επιθεώρηση";',
    'const _lab={s:"τον ψεκασμό",i:"την επιθεώρηση",f:"την αναφορά προσβολής",w:"την καταγραφή ποτίσματος"}[_k8]||"τη δήλωση";',
    "αναίρεση κείμενο")

io.open(P, "wb").write(s.encode("utf-8"))
r = subprocess.run(["node", "--check", P], capture_output=True, text=True)
if r.returncode != 0:
    io.open(P, "wb").write(raw)
    raise SystemExit("node --check απέτυχε — επαναφορά:\n" + r.stderr[:800])
print("OK", len(s.encode("utf-8")))
