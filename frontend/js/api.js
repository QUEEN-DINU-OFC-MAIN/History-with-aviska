const API_URL = 'http://localhost:5000/api';

async function registerUser(data) {
    const res = await fetch(`${API_URL}/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    return res.json();
}

async function loginUser(data) {
    const res = await fetch(`${API_URL}/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    return res.json();
}

async function getContent(grade) {
    const res = await fetch(`${API_URL}/content/${grade}`);
    return res.json();
}
