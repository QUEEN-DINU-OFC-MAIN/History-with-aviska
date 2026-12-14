# 📚 History with Avishka - Online Learning Management System

![History with Avishka](https://i.ibb.co/xS7mpZbc/IMG-20261211-WA0023.jpg)

> **"ඉතිහාසය යනු අතීතය පමණක් නොව, අනාගතය ගොඩනඟන දැනුමයි!"**

Grade 9, 10, සහ 11 සිසුන් සඳහා නිර්මාණය කරන ලද, සම්පූර්ණ Online History Class Management System එකකි. මෙය Node.js, Express, MongoDB සහ Vanilla JavaScript භාවිතයෙන් නිර්මාණය කර ඇත.

---

## ✨ විශේෂාංග (Features)

### 👨‍🎓 සිසුන් සඳහා (Student Features)
- **ලියාපදිංචිය (Registration):** නම, ග්‍රේඩ් එක, පාසල සහ දුරකථන අංකය ලබා දී ලියාපදිංචි වීම.
- **Student ID:** ලියාපදිංචි වූ විට අද්විතීය Student ID එකක් (උදා: `STU10-1234`) ලැබේ.
- **Dashboard:** තමන්ගේ ග්‍රේඩ් එකට අදාල පන්ති, PDF, Short Notes, Videos සහ Live Class බැලීම.
- **Free Content:** නොමිලේ ලබා දෙන Videos සහ PDF Notes සියලුම සිසුන්ට බැලිය හැක.
- **Premium Content:** ගෙවීම් සිදු කර Admin අනුමැතිය ලැබූ පසු Paid PDF සහ Live Classes බැලිය හැක.
- **Chat:** ගුරුතුමා සමඟ Chat කිරීමේ පහසුකම.

### 👨‍🏫 ගුරුතුමා සඳහා (Admin Features)
- **Admin Login:** වෙනම Admin පිටුවක් හරහා ලොග් වීම.
- **Student Approval:** සිසුන් ගෙවීම් කර ඇත්දැයි පරීක්ෂා කර Approve කිරීම.
- **Content Management:** Grade 9, 10, 11 සඳහා වෙන වෙනම Free PDF, Paid PDF, Videos සහ Live Class Links එකතු කිරීම.
- **Real-time Updates:** එකතු කරන Content සිසුන්ගේ Dashboard වලට ක්ෂණිකව ලැබේ.

---

## 🛠️ තාක්ෂණය (Tech Stack)

- **Backend:** Node.js, Express.js, MongoDB, Mongoose, bcryptjs, cors, dotenv
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (Fetch API)
- **Database:** MongoDB Atlas (Cloud)
- **Authentication:** bcryptjs (Password Hashing)

---

## 📁 Project Structure

```text
history-with-avishka/
│
├── backend/
│   ├── package.json
│   ├── .env
│   ├── server.js
│   ├── models/
│   │   ├── User.js
│   │   └── Content.js
│   └── routes/
│       ├── authRoutes.js
│       ├── adminRoutes.js
│       └── studentRoutes.js
│
├── frontend/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── student-dashboard.html
│   ├── admin-login.html
│   ├── admin-dashboard.html
│   ├── css/
│   │   ├── style.css
│   │   ├── dashboard.css
│   │   └── responsive.css
│   ├── js/
│   │   ├── api.js
│   │   ├── auth.js
│   │   ├── student.js
│   │   └── admin.js
│   └── assets/
│       ├── images/
│       └── icons/
│
└── README.md
