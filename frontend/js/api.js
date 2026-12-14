const API_URL = '/api';
const registerUser = async (data) => (await fetch(`${API_URL}/register`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) })).json();
const loginUser = async (data) => (await fetch(`${API_URL}/login`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) })).json();
const getContent = async (grade) => (await fetch(`${API_URL}/content/${grade}`)).json();
const getTimetable = async (grade) => (await fetch(`${API_URL}/timetable/${grade}`)).json();
const getMCQ = async (grade) => (await fetch(`${API_URL}/mcq/${grade}`)).json();
const getChat = async (grade) => (await fetch(`${API_URL}/chat/${grade}`)).json();
const sendChat = async (data) => (await fetch(`${API_URL}/chat`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) })).json();
const saveMarks = async (data) => (await fetch(`${API_URL}/marks`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) })).json();
const getMarks = async (studentId) => (await fetch(`${API_URL}/marks/${studentId}`)).json();
const getAllMarks = async () => (await fetch(`${API_URL}/admin/marks`)).json();
const updateProfile = async (id, data) => (await fetch(`${API_URL}/student/profile/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) })).json();
const getLeaderboard = async (grade) => (await fetch(`${API_URL}/leaderboard/${grade}`)).json();
const issueCertificate = async (data) => (await fetch(`${API_URL}/certificate`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) })).json();
const getCertificates = async (studentId) => (await fetch(`${API_URL}/certificate/${studentId}`)).json();
const parentLogin = async (data) => (await fetch(`${API_URL}/parent/login`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) })).json();
const getNotifications = async (grade) => (await fetch(`${API_URL}/notifications/${grade}`)).json();

// අලුත් APIs
const deleteContent = async (id) => (await fetch(`${API_URL}/admin/content/${id}`, { method: 'DELETE' })).json();
const deleteTimetable = async (id) => (await fetch(`${API_URL}/admin/timetable/${id}`, { method: 'DELETE' })).json();
const getAdminStats = async () => (await fetch(`${API_URL}/admin/stats`)).json();

function showLoading() {
    const loader = document.createElement('div');
    loader.id = 'haLoader';
    loader.innerHTML = `<style>#haLoader{position:fixed;top:0;left:0;width:100%;height:100%;background:#0a0e17;z-index:99999;display:flex;justify-content:center;align-items:center;flex-direction:column;transition:opacity 0.5s;} .ha-text{font-size:5em;font-weight:900;letter-spacing:5px;background:linear-gradient(45deg,#ef4444,#ffffff,#3b82f6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;animation:pulse 1s infinite alternate;} @keyframes pulse{from{transform:scale(0.95);}to{transform:scale(1.05);}} .ha-bar{width:150px;height:4px;background:#1e293b;border-radius:5px;margin-top:20px;overflow:hidden;} .ha-bar-fill{width:50%;height:100%;background:linear-gradient(90deg,#ef4444,#3b82f6);animation:slide 1s infinite;} @keyframes slide{0%{margin-left:-50%;}100%{margin-left:100%;}}</style><div class="ha-text">HA</div><div class="ha-bar"><div class="ha-bar-fill"></div></div>`;
    document.body.appendChild(loader);
    setTimeout(() => { loader.style.opacity = '0'; setTimeout(() => loader.remove(), 500); }, 1200);
}
window.addEventListener('DOMContentLoaded', () => { showLoading(); });
