import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, updateDoc, increment, collection, query, orderBy, limit, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyD7qiaXQdbvKkphIAsvYfgx5EkcrDosGkc",
  authDomain: "edumr-8e0a3.firebaseapp.com",
  projectId: "edumr-8e0a3",
  storageBucket: "edumr-8e0a3.firebasestorage.app",
  messagingSenderId: "447184788910",
  appId: "1:447184788910:web:84b5bca4eeac31161fbc3f",
  measurementId: "G-SH3FTQ17WY"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let isLoginMode = true;
let currentLesson = [];
let currentQuestionIndex = 0;
let userStats = { xp: 0, hearts: 5, streak: 0 };

// --- OVOZ FUNKSIYASI ---
function speak(text) {
    if ('speechSynthesis' in window) {
        const msg = new SpeechSynthesisUtterance(text);
        msg.lang = 'en-US';
        window.speechSynthesis.speak(msg);
    }
}

// --- AUTH ---
document.getElementById('toggle-auth').onclick = () => {
    isLoginMode = !isLoginMode;
    document.getElementById('auth-title').innerText = isLoginMode ? "Kirish" : "Ro'yxatdan o'tyapsiz";
    document.getElementById('auth-btn').innerText = isLoginMode ? "DAVOM ETISH" : "RO'YXATDAN O'TISH";
    document.getElementById('toggle-auth').innerText = isLoginMode ? "Ro'yxatdan o'tish" : "Hisobingiz bormi? Kirish";
};

document.getElementById('auth-btn').onclick = async () => {
    const email = document.getElementById('email').value.trim();
    const pass = document.getElementById('password').value;
    try {
        if (isLoginMode) await signInWithEmailAndPassword(auth, email, pass);
        else {
            const res = await createUserWithEmailAndPassword(auth, email, pass);
            await setDoc(doc(db, "users", res.user.uid), { xp: 0, hearts: 5, streak: 0, email: email });
        }
    } catch (e) { alert("Xato: " + e.message); }
};

// --- NAVIGATSIYA ---
window.showPage = (pageId) => {
    document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
    document.getElementById('page-' + pageId).style.display = 'block';
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    if(event) event.currentTarget.classList.add('active');
    if(pageId === 'leaderboard') loadLeaderboard();
};

// --- LEADERBOARD (REYTING) ---
async function loadLeaderboard() {
    const lbBody = document.getElementById('leaderboard-data');
    lbBody.innerHTML = "<tr><td colspan='3'>Yuklanmoqda...</td></tr>";
    try {
        const q = query(collection(db, "users"), orderBy("xp", "desc"), limit(10));
        const snap = await getDocs(q);
        lbBody.innerHTML = "";
        let rank = 1;
        snap.forEach(doc => {
            const d = doc.data();
            const name = d.email ? d.email.split('@')[0] : "O'yinchi";
            let suffix = rank === 1 ? "1st " : rank === 2 ? "2nd " : rank === 3 ? "3rd " : rank + "th";
            lbBody.innerHTML += `<tr><td>${suffix}</td><td>${name}</td><td>${d.xp || 0} XP</td></tr>`;
            rank++;
        });
    } catch (e) { lbBody.innerHTML = "<tr><td colspan='3'>Index kutilmoqda...</td></tr>"; }
}

// --- GAME LOGIC ---
window.startLesson = async (id) => {
    const snap = await getDoc(doc(db, "lessons", "lesson_" + id));
    if (snap.exists()) {
        currentLesson = snap.data().questions;
        currentQuestionIndex = 0;
        document.getElementById('game-modal').style.display = 'flex';
        renderQuestion();
    } else { alert("Darsni yuklang (uploadMyLesson)!"); }
};

function renderQuestion() {
    const q = currentLesson[currentQuestionIndex];
    speak(q.q); // Savolni o'qish
    const area = document.getElementById('question-area');
    document.getElementById('progress-fill').style.width = (currentQuestionIndex / currentLesson.length * 100) + "%";

    if (q.type === "translate") {
        area.innerHTML = `<h2>"${q.q}"?</h2>
        <div style="display:grid; gap:10px">${q.options.map(o => `<button class="duo-btn-blue" onclick="checkAnswer('${o}')">${o}</button>`).join('')}</div>`;
    } else {
        const scr = q.q.split('').sort(()=>Math.random()-0.5).join('');
        area.innerHTML = `<h2>Tartiblang: <span style="color:orange">${scr}</span></h2>
        <input type="text" id="ans" style="width:100%; padding:15px; border-radius:15px; border:2px solid #ccc; margin-bottom:10px">
        <button class="duo-btn-blue" onclick="checkAnswer()">OK</button>`;
    }
}

window.checkAnswer = async (ans) => {
    const q = currentLesson[currentQuestionIndex];
    const userAns = (ans || document.getElementById('ans').value).toUpperCase().trim();
    if (ans) speak(ans);

    if (userAns === q.a) {
        currentQuestionIndex++;
        if (currentQuestionIndex < currentLesson.length) renderQuestion();
        else finishLesson();
    } else {
        userStats.hearts--; updateUI();
        if(userStats.hearts <= 0) location.reload();
        alert("Xato!");
    }
};

async function finishLesson() {
    await updateDoc(doc(db, "users", auth.currentUser.uid), { xp: increment(20) });
    alert("Dars tugadi! +20 XP");
    location.reload();
}

// --- STATE MONITOR ---
onAuthStateChanged(auth, (user) => {
    if (user) {
        document.getElementById('auth-container').style.display = 'none';
        document.getElementById('main-app').style.display = 'block';
        loadData(user.uid);
    } else {
        document.getElementById('auth-container').style.display = 'flex';
        document.getElementById('main-app').style.display = 'none';
    }
});

async function loadData(uid) {
    const snap = await getDoc(doc(db, "users", uid));
    if (snap.exists()) { userStats = snap.data(); updateUI(); }
}

function updateUI() {
    document.getElementById('xp-val').innerText = userStats.xp || 0;
    document.getElementById('hearts').innerText = userStats.hearts || 0;
    document.getElementById('streak').innerText = userStats.streak || 0;
    document.getElementById('user-email-display').innerText = auth.currentUser.email;
}

document.getElementById('logout-btn').onclick = () => signOut(auth);

// SAVOLLARNI YUKLASH (BIR MARTA ISHLATING)
async function uploadMyLesson() {
    const data = { title: "Unit 1", questions: [
        { type: "translate", q: "Water", a: "SUV", options: ["SUV", "NON", "CHOY"] },
        { type: "scramble", q: "BREAD", a: "BREAD" },
        { type: "translate", q: "Apple", a: "OLMA", options: ["OLMA", "NON", "SUV"] },
        { type: "translate", q: "Mother", a: "ONA", options: ["ONA", "OPA", "XOLA"] },
        { type: "scramble", q: "SCHOOL", a: "SCHOOL" },
        { type: "translate", q: "Book", a: "KITOB", options: ["KITOB", "QALAM", "DAFTAR"] },
        { type: "translate", q: "Home", a: "UY", options: ["UY", "ISH", "MAKTAB"] },
        { type: "scramble", q: "HELLO", a: "HELLO" },
        { type: "translate", q: "Milk", a: "SUT", options: ["SUT", "SUV", "SHARBAT"] },
        { type: "scramble", q: "COFFEE", a: "COFFEE" }
    ]};
    await setDoc(doc(db, "lessons", "lesson_1"), data);
    alert("10 ta savol yuklandi!");
}
// uploadMyLesson(); 
