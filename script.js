// =============================================
// ประกาศตัวแปร Global
// =============================================
let currentUser = {
    role: "",
    name: "",
    childName: "Mr. A",
    avatar: "default-avatar.png",
    phone: "",
    address: "",
    vanNumber: "",
    vanRoute: "",
    school: "",
    grade: ""
};

let vanLocation = {
    lat: 13.7563,
    lng: 100.5018,
    moving: false
};

let students = [];
let friends = [];
let friendRequests = [];
let studentsData = {};
let currentEditingStudentId = null;
let currentStudentUpdating = null;
let vanMap = null;
let vanMarker = null;
let socket = null;
let currentVanId = 'van1';

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const mainApp = document.getElementById('main-app');
const dashboard = document.getElementById('dashboard');
const currentRoleDisplay = document.getElementById('current-role');
const weeklyReportModal = document.getElementById('weeklyReportModal');
const weeklyReportContent = document.getElementById('weekly-report-content');
const updateStatusModal = document.getElementById('updateStatusModal');

// =============================================
// ฟังก์ชัน Utility
// =============================================
function getElement(id) {
    const element = document.getElementById(id);
    if (!element) {
        console.error(`Element with ID '${id}' not found`);
        return null;
    }
    return element;
}

function closeAllModals() {
    const modals = [
        'profileModal',
        'friendManagementModal',
        'studentManagementModal',
        'studentFormModal',
        'weeklyReportModal',
        'updateStatusModal'
    ];

    modals.forEach(modalId => {
        const modal = getElement(modalId);
        if (modal) modal.style.display = 'none';
    });
}

// =============================================
// ฟังก์ชันการจัดการผู้ใช้
// =============================================
function login() {
    const username = getElement('username').value;
    const password = getElement('password').value;
    const role = getElement('role').value;

    if (!username || !password) {
        alert('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
        return;
    }

    currentUser = {
        role: role,
        name: username,
        childName: role === 'parent' ? 'Mr. A' : '',
        avatar: role === 'teacher' ? 'teacher-avatar.png' :
            role === 'parent' ? 'image/profile.png' : 'driver-avatar.png',
        phone: '081-234-5678',
        address: role === 'parent' ? '123 ถนนตัวอย่าง กรุงเทพ' : '',
        vanNumber: role === 'driver' ? 'กข 1234' : '',
        vanRoute: role === 'driver' ? 'เส้นทาง A - โรงเรียน XYZ' : '',
        school: role === 'teacher' ? 'โรงเรียนตัวอย่าง' : '',
        grade: role === 'teacher' ? 'ประถมศึกษาปีที่ 1-3' : ''
    };

    localStorage.setItem('loggedInUser', JSON.stringify(currentUser));

    getElement('login-screen').style.display = 'none';
    getElement('main-app').style.display = 'block';

    const roleName = role === "teacher" ? "คุณครู" :
        role === "parent" ? "ผู้ปกครอง" : "คนขับรถ";
    getElement('current-role').textContent = roleName;
    getElement('user-avatar').src = currentUser.avatar;

    initApp();
}

// =============================================
// ฟังก์ชันตรวจสอบสถานะล็อกอิน
// =============================================
function checkLoginStatus() {
    const loggedInUser = localStorage.getItem('currentUser');
    const token = localStorage.getItem('token');

    if (!loggedInUser || !token) {
        // ถ้าไม่ได้ล็อกอิน ให้ redirect ไปหน้า Login
        window.location.href = 'login.html';
        return;
    }

    // ถ้าล็อกอินแล้ว ให้โหลดข้อมูลผู้ใช้
    currentUser = JSON.parse(loggedInUser);
    initApp();
}

// =============================================
// ฟังก์ชันล็อกเอาท์
// =============================================
function logout() {
    // ลบข้อมูลการล็อกอิน
    localStorage.removeItem('currentUser');
    localStorage.removeItem('token');

    // Disconnect WebSocket ถ้ามี
    if (socket) {
        socket.disconnect();
        socket = null;
    }

    // Redirect ไปหน้า Login
    window.location.href = 'login.html';
}

// =============================================
// การเรียกใช้เมื่อหน้าเว็บโหลดเสร็จ
// =============================================
document.addEventListener('DOMContentLoaded', function () {
    checkLoginStatus();

    // เพิ่ม event listener สำหรับปุ่มล็อกอิน
    getElement('login-btn').addEventListener('click', login);

    // เพิ่ม event listener สำหรับปุ่มล็อกเอาท์
    const logoutBtn = getElement('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
});

// =============================================
// ฟังก์ชันการจัดการโปรไฟล์
// =============================================
function showProfile() {
    const profileModal = getElement('profileModal');
    if (!profileModal) return;

    getElement('profile-name').textContent = currentUser.name;
    getElement('profile-role').textContent = currentUser.role === 'teacher' ? 'คุณครู' :
        currentUser.role === 'parent' ? 'ผู้ปกครอง' : 'คนขับรถ';
    getElement('profile-avatar').src = currentUser.avatar || 'default-avatar.png';

    // ซ่อนทุกส่วนก่อน
    ['parent-profile-section', 'student-list-section', 'driver-profile-section', 'teacher-profile-section']
        .forEach(id => {
            const element = getElement(id);
            if (element) element.classList.add('hidden');
        });

    // แสดงส่วนที่เกี่ยวข้องตามบทบาท
    if (currentUser.role === 'parent') {
        getElement('parent-profile-section').classList.remove('hidden');
        getElement('student-list-section').classList.remove('hidden');
        getElement('parent-phone').textContent = currentUser.phone || '-';
        getElement('parent-address').textContent = currentUser.address || '-';

        const myStudents = studentsData[currentUser.name] || [];
        const studentListHTML = myStudents.length > 0 ?
            myStudents.map(student => `
                <div class="student-item">
                    <img src="${student.image || 'default-student.png'}" class="student-avatar">
                    <div>
                        <strong>${student.name}</strong>
                        <p>โรงเรียน: ${student.school || '-'}</p>
                    </div>
                </div>
            `).join('') : '<p>ยังไม่มีนักเรียนในความดูแล</p>';

        getElement('profile-student-list').innerHTML = studentListHTML;
    }
    else if (currentUser.role === 'driver') {
        getElement('driver-profile-section').classList.remove('hidden');
        getElement('van-number').textContent = currentUser.vanNumber || '-';
        getElement('van-route').textContent = currentUser.vanRoute || '-';
    }
    else if (currentUser.role === 'teacher') {
        getElement('teacher-profile-section').classList.remove('hidden');
        getElement('teacher-school').textContent = currentUser.school || '-';
        getElement('teacher-grade').textContent = currentUser.grade || '-';
    }

    if (profileModal) {
        if (!profileModal.querySelector('.edit-profile-btn')) {
            const editButton = document.createElement('button');
            editButton.className = 'login-btn edit-profile-btn';
            editButton.textContent = 'แก้ไขโปรไฟล์';
            editButton.onclick = openEditProfileForm;
            const modalContent = profileModal.querySelector('.modal-content');
            if (modalContent) {
                modalContent.appendChild(editButton);
            }
        }
    }

    profileModal.style.display = 'flex';
}

function closeProfileModal() {
    getElement('profileModal').style.display = 'none';
}

// =============================================
// ฟังก์ชันการจัดการนักเรียน
// =============================================
function openStudentManagement() {
    const myStudents = studentsData[currentUser.name] || [];
    getElement('student-list').innerHTML = myStudents.map(student => `
        <div class="student-item">
            <div class="student-info">
                <img src="${student.image || 'default-student.png'}" class="student-avatar">
                <div>
                    <h4>${student.name}</h4>
                    <p>โรงเรียน: ${student.school}</p>
                    <p>ระดับชั้น: ${student.grade}</p>
                </div>
            </div>
            <div class="student-actions">
                <button onclick="editStudent('${student.id}')">แก้ไข</button>
                <button onclick="removeStudent('${student.id}')">ลบ</button>
            </div>
        </div>
    `).join('');

    getElement('studentManagementModal').style.display = 'flex';
}

function closeStudentManagementModal() {
    getElement('studentManagementModal').style.display = 'none';
}

function openAddStudentForm() {
    currentEditingStudentId = null;
    const formModal = getElement('studentFormModal');
    if (!formModal) return;

    getElement('student-form-title').textContent = 'เพิ่มนักเรียน';
    getElement('student-name').value = '';
    getElement('student-school').value = '';
    getElement('student-grade').value = '';
    getElement('student-image').value = '';
    getElement('student-image-preview').innerHTML = '';

    formModal.style.display = 'flex';
}

function closeStudentFormModal() {
    getElement('studentFormModal').style.display = 'none';
}

function editStudent(studentId) {
    const myStudents = studentsData[currentUser.name] || [];
    const student = myStudents.find(s => s.id === studentId);
    if (student) {
        currentEditingStudentId = studentId;
        getElement('student-form-title').textContent = 'แก้ไขนักเรียน';
        getElement('student-name').value = student.name;
        getElement('student-school').value = student.school;
        getElement('student-grade').value = student.grade;
        getElement('student-image-preview').innerHTML = student.image ?
            `<img src="${student.image}" style="max-width: 100px; max-height: 100px;">` : '';
        getElement('studentFormModal').style.display = 'flex';
    }
}

function saveStudent() {
    const name = getElement('student-name').value;
    const school = getElement('student-school').value;
    const grade = getElement('student-grade').value;
    const imageFile = getElement('student-image').files[0];

    if (!name) {
        alert('กรุณากรอกชื่อนักเรียน');
        return;
    }

    let imageUrl = '';
    if (imageFile) {
        imageUrl = URL.createObjectURL(imageFile);
    }

    if (!studentsData[currentUser.name]) {
        studentsData[currentUser.name] = [];
    }

    if (currentEditingStudentId) {
        const index = studentsData[currentUser.name].findIndex(s => s.id === currentEditingStudentId);
        if (index !== -1) {
            studentsData[currentUser.name][index] = {
                id: currentEditingStudentId,
                name,
                school,
                grade,
                image: imageUrl || studentsData[currentUser.name][index].image
            };
        }
    } else {
        const newStudent = {
            id: 'student-' + Date.now(),
            name,
            school,
            grade,
            image: imageUrl
        };
        studentsData[currentUser.name].push(newStudent);
    }

    localStorage.setItem('studentsData', JSON.stringify(studentsData));
    closeStudentFormModal();
    openStudentManagement();

    if (socket) {
        socket.emit('updateStudentData', {
            userId: currentUser.name,
            students: studentsData[currentUser.name]
        });
    }
}

// ฟังก์ชันจัดการการเชิญนักเรียน
function openInviteStudentModal() {
    getElement('inviteStudentModal').style.display = 'flex';
}

function closeInviteStudentModal() {
    getElement('inviteStudentModal').style.display = 'none';
}

function sendInvitation() {
    const studentName = getElement('invite-student-name').value;
    const parentPhone = getElement('invite-parent-phone').value;

    if (!studentName || !parentPhone) {
        alert('กรุณากรอกข้อมูลให้ครบถ้วน');
        return;
    }

    // ในระบบจริงควรส่งข้อมูลไปยังเซิร์ฟเวอร์
    if (socket) {
        socket.emit('sendInvitation', {
            driverId: currentUser.name,
            studentName: studentName,
            parentPhone: parentPhone,
            vanNumber: currentUser.vanNumber,
            vanRoute: currentUser.vanRoute
        });
    }

    alert(`ส่งคำเชิญให้นักเรียน ${studentName} เรียบร้อยแล้ว`);
    closeInviteStudentModal();
}

// =============================================
// ฟังก์ชันการจัดการเพื่อน
// =============================================
function updateFriendRequestBadge(count) {
    const badge = getElement('friend-request-badge');
    if (count > 0) {
        badge.textContent = count;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

function openFriendManagement() {
    const modal = getElement('friendManagementModal');
    if (!modal) return;

    const friendList = getElement('friend-list');
    if (friendList) {
        friendList.innerHTML = friends.map(friend => `
            <div class="friend-item">
                <div class="friend-info">
                    <img src="${friend.avatar || 'default-avatar.png'}" class="friend-avatar">
                    <span>${friend.name} (${friend.role})</span>
                </div>
                ${currentUser.role === 'driver' ?
                `<button onclick="inviteToVan('${friend.id}')">เชิญขึ้นรถ</button>` : ''}
            </div>
        `).join('');
    }

    modal.style.display = 'flex';
}

function closeFriendManagementModal() {
    getElement('friendManagementModal').style.display = 'none';
}

function searchFriend() {
    const searchTerm = getElement('friend-search').value.toLowerCase();
    const results = [
        { id: 'user1', name: 'John Doe', role: 'parent', avatar: 'avatar1.jpg' },
        { id: 'user2', name: 'Jane Smith', role: 'teacher', avatar: 'avatar2.jpg' }
    ].filter(user =>
        user.name.toLowerCase().includes(searchTerm) ||
        user.id.toLowerCase().includes(searchTerm)
    ).filter(user => !friends.some(f => f.id === user.id));

    const resultsHtml = results.map(user => `
        <div class="friend-result-item">
            <div class="friend-info">
                <img src="${user.avatar || 'default-avatar.png'}" class="friend-avatar">
                <span>${user.name} (${user.role})</span>
            </div>
            <button onclick="sendFriendRequest('${user.id}')">เพิ่มเพื่อน</button>
        </div>
    `).join('');

    getElement('friend-search-results').innerHTML = resultsHtml || '<p>ไม่พบผู้ใช้</p>';
}

function sendFriendRequest(userId) {
    const newRequest = {
        from: currentUser.name,
        to: userId,
        status: 'pending',
        timestamp: new Date().toISOString()
    };
    friendRequests.push(newRequest);
    localStorage.setItem('friendRequests', JSON.stringify(friendRequests));
    alert('ส่งคำขอเป็นเพื่อนเรียบร้อยแล้ว');
}

function acceptFriendRequest(requestId) {
    const request = friendRequests.find(req => req.id === requestId);
    if (request) {
        request.status = 'accepted';
        const newFriend = {
            id: request.from,
            name: request.fromName,
            role: request.fromRole,
            avatar: request.fromAvatar
        };
        friends.push(newFriend);

        localStorage.setItem('friends', JSON.stringify(friends));
        localStorage.setItem('friendRequests', JSON.stringify(friendRequests));

        updateFriendRequestBadge(friendRequests.filter(req =>
            req.to === currentUser.name && req.status === 'pending').length);

        if (socket) {
            socket.emit('acceptFriendRequest', {
                requestId,
                userId: currentUser.name,
                friendId: request.from
            });
        }
    }
}

function inviteToVan(friendId) {
    if (socket && currentVanId) {
        socket.emit('inviteToVan', {
            vanId: currentVanId,
            fromUser: currentUser,
            toUserId: friendId
        });
        alert('ส่งคำเชิญเรียบร้อยแล้ว');
    }
}

// =============================================
// ฟังก์ชัน Dashboard และสถานะ
// =============================================
function initApp() {
    connectSocket();
    loadMainRoutePage();
    loadAdditionalData();

    // โหลดข้อมูลโปรไฟล์จาก localStorage
    const savedUser = localStorage.getItem('loggedInUser');
    if (savedUser) {
        const userData = JSON.parse(savedUser);
        currentUser = { ...currentUser, ...userData };
    }

    if (currentUser.role === 'driver') {
        simulateVanMovement();
    }

    if (localStorage.getItem('students')) {
        students = JSON.parse(localStorage.getItem('students'));
    }

}

// ฟังก์ชันเปิดฟอร์มแก้ไขโปรไฟล์
function openEditProfileForm() {
    const modal = getElement('editProfileModal');
    if (!modal) return;

    getElement('edit-profile-name').value = currentUser.name;
    getElement('edit-profile-phone').value = currentUser.phone || '';
    getElement('edit-profile-address').parentElement.style.display = 'none';
    getElement('driver-edit-fields').style.display = 'none';
    getElement('teacher-edit-fields').style.display = 'none';

    if (currentUser.role === 'parent') {
        getElement('edit-profile-address').parentElement.style.display = '';
    } else if (currentUser.role === 'driver') {
        getElement('driver-edit-fields').style.display = '';
    } else if (currentUser.role === 'teacher') {
        getElement('teacher-edit-fields').style.display = '';
    }

    const preview = getElement('profile-image-preview');
    preview.innerHTML = currentUser.avatar
        ? `<img src="${currentUser.avatar}" width="100">`
        : '<img src="default-avatar.png" width="100">';

    modal.style.display = 'flex';
}

// ฟังก์ชันบันทึกการเปลี่ยนแปลงโปรไฟล์
function saveProfileChanges() {
    // อัพเดทข้อมูลพื้นฐาน
    currentUser.name = getElement('edit-profile-name').value;
    currentUser.phone = getElement('edit-profile-phone').value;
    currentUser.address = getElement('edit-profile-address').value;

    // อัพเดทข้อมูลเฉพาะบทบาท
    if (currentUser.role === 'driver') {
        currentUser.vanNumber = getElement('edit-van-number').value;
        currentUser.vanRoute = getElement('edit-van-route').value;
    } else if (currentUser.role === 'teacher') {
        currentUser.school = getElement('edit-school').value;
        currentUser.grade = getElement('edit-grade').value;
    }

    // อัพเดทรูปภาพ (ถ้ามี)
    const imageFile = getElement('profile-image-upload').files[0];
    if (imageFile) {
        currentUser.avatar = URL.createObjectURL(imageFile);
    }

    // บันทึกข้อมูล
    localStorage.setItem('loggedInUser', JSON.stringify(currentUser));

    // อัพเดทการแสดงผล
    getElement('user-avatar').src = currentUser.avatar;
    getElement('profile-name').textContent = currentUser.name;

    // ปิด modal
    closeEditProfileModal();
    showProfile();

    alert('บันทึกการเปลี่ยนแปลงเรียบร้อยแล้ว');
}

function closeEditProfileModal() {
    getElement('editProfileModal').style.display = 'none';
}

function loadAdditionalData() {
    if (localStorage.getItem('friends')) {
        friends = JSON.parse(localStorage.getItem('friends'));
    }
    if (localStorage.getItem('friendRequests')) {
        friendRequests = JSON.parse(localStorage.getItem('friendRequests'));
    }
    if (localStorage.getItem('studentsData')) {
        studentsData = JSON.parse(localStorage.getItem('studentsData'));
    }

    const pendingRequests = friendRequests.filter(req =>
        req.to === currentUser.name && req.status === 'pending').length;
    updateFriendRequestBadge(pendingRequests);
}

function loadMainRoutePage() {
    const dashboard = getElement('dashboard');
    if (!dashboard) return;

    dashboard.innerHTML = `
        <div class="route-options">
            <div class="route-card">
                <h3>เมนูหลัก</h3>
                <div class="route-buttons">
                    <button class="route-btn" onclick="openFriendManagement()">
                        <img src="image/friend.png" alt="เพิ่มเพื่อน">
                        <span>เพิ่มเพื่อน</span>
                    </button>
                    <button class="route-btn" onclick="openStudentManagement()">
                        <img src="image/student.png" alt="ข้อมูลนักเรียน">
                        <span>ข้อมูลนักเรียน</span>
                    </button>
                    <button class="route-btn" onclick="loadStatusPage()">
                        <img src="image/status.png" alt="สถานะ">
                        <span>สถานะ</span>
                    </button>
                </div>
            </div>
        </div>
    `;
}

function loadStatusPage() {
    if (currentUser.role === "teacher") {
        loadTeacherDashboard();
    } else if (currentUser.role === "parent") {
        loadParentDashboard();
    } else if (currentUser.role === "driver") {
        loadDriverDashboard();
    }
}

function loadTeacherDashboard() {
    getElement('dashboard').innerHTML = `
        <div class="card">
            <button class="back-btn" onclick="loadMainRoutePage()">&larr; กลับสู่เมนูหลัก</button>
            <h3 class="card-title">สถานะนักเรียนทั้งหมด <button class="refresh-btn" onclick="refreshDashboard()">รีเฟรช</button></h3>
            <table class="status-table">
                <thead>
                    <tr>
                        <th>ชื่อนักเรียน</th>
                        <th>สถานะ</th>
                        <th>เวลาขึ้นรถ</th>
                        <th>ถึงโรงเรียน</th>
                        <th>รายสัปดาห์</th>
                    </tr>
                </thead>
                <tbody id="teacher-status-table"></tbody>
            </table>
        </div>
        <div class="card">
            <h3 class="card-title">จัดการเพื่อน</h3>
            <button class="login-btn" onclick="openFriendManagement()">จัดการเพื่อน</button>
        </div>
    `;

    // โหลดข้อมูลนักเรียน
    const tableBody = getElement('teacher-status-table');
    tableBody.innerHTML = students.map(student => {
        let statusBadge = '';
        if (student.status === 'present') statusBadge = '<span class="status-badge badge-present">มา</span>';
        else if (student.status === 'absent') statusBadge = '<span class="status-badge badge-absent">ลา</span>';
        else if (student.status === 'late') statusBadge = '<span class="status-badge badge-late">สาย</span>';

        let arrivedStatus = '';
        if (student.arrived) arrivedStatus = '<span class="status-badge badge-arrived">ถึงแล้ว</span>';
        else if (student.status === 'present' || student.status === 'late') arrivedStatus = '<span style="color: var(--absent-color)">ยังไม่ถึง</span>';
        else arrivedStatus = '-';

        return `
            <tr>
                <td>${student.name}</td>
                <td>${statusBadge}</td>
                <td>${student.time}</td>
                <td>${arrivedStatus}</td>
                <td><button onclick="showWeeklyReport('${student.name}')" style="color: var(--primary-color); background: none; border: none; cursor: pointer;">ดูรายงาน</button></td>
            </tr>
        `;
    }).join('');
}

function loadParentDashboard() {
    getElement('dashboard').innerHTML = `
        <div class="card">
            <button class="back-btn" onclick="loadMainRoutePage()">&larr; กลับสู่เมนูหลัก</button>
            <h3 class="card-title">สถานะนักเรียนของคุณ <button class="refresh-btn" onclick="refreshDashboard()">รีเฟรช</button></h3>
            <table class="status-table">
                <thead>
                    <tr>
                        <th>ชื่อนักเรียน</th>
                        <th>สถานะ</th>
                        <th>เวลาขึ้นรถ</th>
                        <th>ถึงโรงเรียน</th>
                        <th>รายสัปดาห์</th>
                    </tr>
                </thead>
                <tbody id="parent-status-table"></tbody>
            </table>
        </div>
        <div class="card">
            <h3 class="card-title">
                ตำแหน่งรถโรงเรียน 
                <button class="refresh-btn" onclick="toggleMapSize()">🔍 ขยายแผนที่</button>
            </h3>
            <iframe 
                id="van-map-iframe"
                loading="lazy"
                allowfullscreen
                style="width:100%; height:300px; border:0; border-radius:8px;"
                src="https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d236.06984125761838!2d98.983857!3d18.792918!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x30da3a9a71d80adf%3A0xe41f657fc5052416!2z4Lin4Li04LiX4Lii4Liy4Lil4Lix4Lii4LmA4LiX4LiE4LiZ4Li04LiE4LmA4LiK4Li14Lii4LiH4LmD4Lir4Lih4LmI!5e0!3m2!1sth!2sus!4v1754816823730!5m2!1sth!2sus">
            </iframe>
            <p style="margin-top:8px;">
                <a href="https://maps.app.goo.gl/bQXYxVwpRrMMHJ7q7" target="_blank" style="color: var(--primary-color);">
                    เปิดใน Google Maps
                </a>
            </p>
        </div>
        <div class="card">
            <h3 class="card-title">จัดการข้อมูลนักเรียน</h3>
            <button class="login-btn" onclick="openStudentManagement()">จัดการนักเรียน</button>
        </div>
        <div class="card">
            <h3 class="card-title">จัดการเพื่อน</h3>
            <button class="login-btn" onclick="openFriendManagement()">จัดการเพื่อน</button>
        </div>
    `;

    // โหลดข้อมูลนักเรียนเฉพาะของลูก
    const child = students.find(s => s.name === currentUser.childName);
    if (child) {
        let statusBadge = child.status === 'present' ? '<span class="status-badge badge-present">มา</span>' :
            child.status === 'absent' ? '<span class="status-badge badge-absent">ลา</span>' :
                '<span class="status-badge badge-late">สาย</span>';

        let arrivedStatus = child.arrived ? '<span class="status-badge badge-arrived">ถึงแล้ว</span>' :
            (child.status === 'present' || child.status === 'late') ? '<span style="color: var(--absent-color)">ยังไม่ถึง</span>' : '-';

        getElement('parent-status-table').innerHTML = `
            <tr>
                <td>${child.name}</td>
                <td>${statusBadge}</td>
                <td>${child.time}</td>
                <td>${arrivedStatus}</td>
                <td><button onclick="showWeeklyReport('${child.name}')" style="color: var(--primary-color); background:none; border:none; cursor:pointer;">ดูรายงาน</button></td>
            </tr>
        `;
    }
}

function loadDriverDashboard() {
    getElement('dashboard').innerHTML = `
        <div class="card">
            <button class="back-btn" onclick="loadMainRoutePage()">&larr; กลับสู่เมนูหลัก</button>
            <h3 class="card-title">สถานะนักเรียนทั้งหมด <button class="refresh-btn" onclick="refreshDashboard()">รีเฟรช</button></h3>
            <table class="status-table">
                <thead>
                    <tr>
                        <th>ชื่อนักเรียน</th>
                        <th>สถานะ</th>
                        <th>เวลาขึ้นรถ</th>
                        <th>ถึงโรงเรียน</th>
                        <th>การดำเนินการ</th>
                    </tr>
                </thead>
                <tbody id="driver-status-table"></tbody>
            </table>
        </div>
        <div class="card">
            <h3 class="card-title">จัดการเพื่อน</h3>
            <button class="login-btn" onclick="openFriendManagement()">จัดการเพื่อน</button>
        </div>
    `;

    // โหลดข้อมูลนักเรียนทั้งหมดพร้อมปุ่มอัปเดตสถานะ
    const tableBody = getElement('driver-status-table');
    tableBody.innerHTML = students.map(student => {
        let statusBadge = '';
        if (student.status === 'present') statusBadge = '<span class="status-badge badge-present">มา</span>';
        else if (student.status === 'absent') statusBadge = '<span class="status-badge badge-absent">ลา</span>';
        else if (student.status === 'late') statusBadge = '<span class="status-badge badge-late">สาย</span>';

        let arrivedStatus = '';
        if (student.arrived) arrivedStatus = '<span class="status-badge badge-arrived">ถึงแล้ว</span>';
        else if (student.status === 'present' || student.status === 'late') arrivedStatus = '<span style="color: var(--absent-color)">ยังไม่ถึง</span>';
        else arrivedStatus = '-';

        return `
            <tr>
                <td>${student.name}</td>
                <td>${statusBadge}</td>
                <td>${student.time}</td>
                <td>${arrivedStatus}</td>
                <td><button onclick="openUpdateModal(${student.id})" class="update-btn">อัปเดต</button></td>
            </tr>
        `;
    }).join('');
}

function refreshDashboard() {
    getElement('dashboard').innerHTML = `
        <div style="text-align:center; padding:20px;">
            <span style="font-size:1.2em; color: var(--primary-color);">
                🔄 กำลังรีเฟรช...
            </span>
        </div>
    `;
    setTimeout(() => loadDashboard(), 800);
}

function toggleMapSize() {
    const iframe = getElement('van-map-iframe');
    if (iframe) {
        iframe.style.height = iframe.style.height === '500px' ? '300px' : '500px';
    }
}

function loadStatusPage() {
    // เพิ่มปุ่มย้อนกลับที่ด้านบนของ dashboard
    const backButton = `
        <button class="back-btn" onclick="loadMainRoutePage()">
            &larr; กลับสู่เมนูหลัก
        </button>
    `;

    if (currentUser.role === "teacher") {
        getElement('dashboard').innerHTML = backButton;
        loadTeacherDashboard();
    } else if (currentUser.role === "parent") {
        getElement('dashboard').innerHTML = backButton;
        loadParentDashboard();
    } else if (currentUser.role === "driver") {
        getElement('dashboard').innerHTML = backButton;
        loadDriverDashboard();
    }
}

// =============================================
// ฟังก์ชันการจัดการสถานะนักเรียน
// =============================================
function openUpdateModal(studentId) {
    const student = students.find(s => s.id === studentId);
    if (student) {
        currentStudentUpdating = studentId;
        getElement('update-status-select').value = student.status;
        getElement('update-arrived-checkbox').checked = student.arrived;
        getElement('updateStatusModal').style.display = 'flex';
    }
}

function closeUpdateModal() {
    getElement('updateStatusModal').style.display = 'none';
    currentStudentUpdating = null;
}

function confirmStatusUpdate() {
    if (currentStudentUpdating) {
        const status = getElement('update-status-select').value;
        const arrived = getElement('update-arrived-checkbox').checked;
        const student = students.find(s => s.id === currentStudentUpdating);

        if (student) {
            student.status = status;
            student.arrived = arrived;
            const now = new Date();
            const hours = now.getHours().toString().padStart(2, '0');
            const minutes = now.getMinutes().toString().padStart(2, '0');

            if (status === 'present' || status === 'late') {
                student.time = `${hours}:${minutes} น.`;
                if (status === 'late') student.time += ' (สาย)';
            } else {
                student.time = 'ลา';
                student.arrived = false;
            }

            closeUpdateModal();
            loadDashboard();
            broadcastUpdate(student);

            localStorage.setItem('students', JSON.stringify(students));

            if (socket && currentVanId) {
                socket.emit('statusUpdate', {
                    vanId: currentVanId,
                    studentId: student.id,
                    status: student.status,
                    arrived: student.arrived,
                    time: student.time
                });
            }
        }
    }
}

function broadcastUpdate(updatedStudent) {
    console.log(`Broadcasting update for ${updatedStudent.name}`);
}

function showWeeklyReport(studentName) {
    const studentData = weeklyData[studentName] || [];
    let html = `
        <h4>${studentName}</h4>
        <table class="weekly-table">
            <thead>
                <tr>
                    <th>วัน</th>
                    <th>สถานะ</th>
                    <th>เวลา</th>
                    <th>ถึงโรงเรียน</th>
                </tr>
            </thead>
            <tbody>
    `;

    studentData.forEach(day => {
        let statusClass = '';
        if (day.status === 'present') statusClass = 'day-present';
        else if (day.status === 'absent') statusClass = 'day-absent';
        else if (day.status === 'late') statusClass = 'day-late';

        let statusText = '';
        if (day.status === 'present') statusText = 'มา';
        else if (day.status === 'absent') statusText = 'ลา';
        else if (day.status === 'late') statusText = 'สาย';

        let arrivedText = day.arrived ? 'ถึงแล้ว' : 'ยังไม่ถึง';
        let arrivedClass = day.arrived ? 'badge-arrived' : '';

        html += `
            <tr>
                <td>${day.day}</td>
                <td class="${statusClass}">${statusText}</td>
                <td>${day.time}</td>
                <td><span class="status-badge ${arrivedClass}">${arrivedText}</span></td>
            </tr>
        `;
    });

    html += `
            </tbody>
        </table>
    `;

    getElement('weekly-report-content').innerHTML = html;
    getElement('weeklyReportModal').style.display = 'flex';
}

function closeModal() {
    getElement('weeklyReportModal').style.display = 'none';
}

// =============================================
// ฟังก์ชันการจัดการแผนที่และการเคลื่อนที่
// =============================================
function initMap() {
    if (getElement('van-map')) {
        vanMap = new google.maps.Map(getElement('van-map'), {
            center: { lat: vanLocation.lat, lng: vanLocation.lng },
            zoom: 15
        });

        vanMarker = new google.maps.Marker({
            position: { lat: vanLocation.lat, lng: vanLocation.lng },
            map: vanMap,
            title: "รถโรงเรียน",
            icon: {
                url: "https://maps.google.com/mapfiles/ms/icons/blue-dot.png"
            }
        });

        students.forEach(student => {
            if (student.status === 'present' || student.status === 'late') {
                new google.maps.Marker({
                    position: { lat: student.lat, lng: student.lng },
                    map: vanMap,
                    title: student.name,
                    icon: {
                        url: "https://maps.google.com/mapfiles/ms/icons/green-dot.png"
                    }
                });
            }
        });
    }
}

function simulateVanMovement() {
    if (currentUser.role === 'driver' || currentUser.role === 'parent') {
        vanLocation.moving = true;

        const moveVan = () => {
            if (vanLocation.moving) {
                vanLocation.lat += (Math.random() - 0.5) * 0.001;
                vanLocation.lng += (Math.random() - 0.5) * 0.001;

                if (vanMarker) {
                    vanMarker.setPosition({ lat: vanLocation.lat, lng: vanLocation.lng });
                    if (vanMap) vanMap.panTo({ lat: vanLocation.lat, lng: vanLocation.lng });
                }

                students.forEach(student => {
                    if (student.status === 'present' && !student.arrived) {
                        student.lat = vanLocation.lat + (Math.random() - 0.5) * 0.0005;
                        student.lng = vanLocation.lng + (Math.random() - 0.5) * 0.0005;
                    }
                });

                setTimeout(moveVan, 3000);
            }
        };

        moveVan();
    }
}

// =============================================
// ฟังก์ชันการจัดการ WebSocket
// =============================================
function connectSocket() {
    if (socket) return;
    socket = io('http://localhost:3000');

    socket.on('connect', () => {
        console.log('connected to socket', socket.id);
        if (currentVanId) {
            socket.emit('joinVan', { vanId: currentVanId, user: currentUser });
        }
    });

    socket.on('studentUpdate', (payload) => {
        console.log('studentUpdate received', payload);
        const st = students.find(s => s.id === payload.studentId);
        if (st) {
            st.status = payload.status;
            st.arrived = payload.arrived;
            st.time = payload.time;
        }
        loadDashboard();
    });

    socket.on('invitation', (data) => {
        if (data.toUserId === currentUser.name || data.toUserId === currentUser.id) {
            friends.push({ userId: data.fromUser.id, vanId: data.vanId });
            alert(`${data.fromUser.name} เชิญคุณเข้าร่วม van ${data.vanId}`);
        }
    });
}

// =============================================
// Event Listeners
// =============================================
window.onclick = function (event) {
    if (event.target.classList.contains('modal')) {
        closeAllModals();
    }
};

document.addEventListener('DOMContentLoaded', function () {
    checkLoginStatus();
});

// =============================================
// อื่นๆ
// =============================================

let mailbox = [];

function openMailbox() {
    const modal = getElement('mailboxModal');
    if (!modal) return;

    const mailList = getElement('mail-list');
    if (mailbox.length === 0) {
        mailList.innerHTML = '<p>ไม่มีข้อความ</p>';
    } else {
        mailList.innerHTML = mailbox.map(mail => `
            <div class="mail-item">
                <strong>${mail.title}</strong>
                <p>${mail.message}</p>
                <small>${mail.date}</small>
            </div>
        `).join('');
    }

    // เคลียร์ badge หลังอ่าน
    updateMailBadge(0);
    modal.style.display = 'flex';
}

function closeMailbox() {
    getElement('mailboxModal').style.display = 'none';
}

function updateMailBadge(count) {
    const badge = getElement('mail-badge');
    if (count > 0) {
        badge.textContent = count;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

// ตัวอย่างการเพิ่มข้อความใหม่
function receiveNewMail(title, message) {
    mailbox.push({
        title: title,
        message: message,
        date: new Date().toLocaleString()
    });
    updateMailBadge(mailbox.length);
}


//สมัครสมาชิก 
// ฟังก์ชันแสดงฟอร์มสมัครสมาชิก
function showRegisterForm() {
    document.getElementById('login-screen').querySelector('.login-container').style.display = 'none';
    document.getElementById('register-form').style.display = 'block';
}

// ฟังก์ชันแสดงฟอร์มล็อกอิน
function showLoginForm() {
    document.getElementById('register-form').style.display = 'none';
    document.getElementById('login-screen').querySelector('.login-container').style.display = 'block';
}

// ฟังก์ชันตรวจสอบบทบาทสำหรับฟอร์มสมัครสมาชิก
document.getElementById('reg-role').addEventListener('change', function () {
    const role = this.value;
    document.getElementById('reg-school-group').style.display = role === 'teacher' ? 'block' : 'none';
    document.getElementById('reg-grade-group').style.display = role === 'teacher' ? 'block' : 'none';
});

// =============================================
// ฟังก์ชันสมัครสมาชิก
// =============================================
async function register() {
    const username = document.getElementById('reg-username').value;
    const password = document.getElementById('reg-password').value;
    const name = document.getElementById('reg-name').value;
    const role = document.getElementById('reg-role').value;
    const phone = document.getElementById('reg-phone').value;
    const school = role === 'teacher' ? document.getElementById('reg-school').value : '';
    const grade = role === 'teacher' ? document.getElementById('reg-grade').value : '';

    if (!username || !password || !name || !role) {
        alert('กรุณากรอกข้อมูลให้ครบถ้วน');
        return;
    }

    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                username,
                password,
                name,
                role,
                phone,
                school,
                grade
            })
        });

        // ตรวจสอบสถานะการตอบสนอง
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Server responded with:', errorText);
            throw new Error(errorText || 'Registration failed');
        }

        // ตรวจสอบว่ามีข้อมูลใน response หรือไม่
        const responseText = await response.text();
        if (!responseText) {
            throw new Error('Empty response from server');
        }

        // พยายามแปลงเป็น JSON
        let data;
        try {
            data = JSON.parse(responseText);
        } catch (e) {
            console.error('Failed to parse JSON:', e);
            throw new Error('Invalid server response');
        }

        alert(data.message || 'สมัครสมาชิกสำเร็จ!');
        window.location.href = 'login.html';

    } catch (error) {
        console.error('Registration error:', error);
        alert('เกิดข้อผิดพลาด: ' + error.message);
    }
}

// =============================================
// ฟังก์ชันการล็อกอิน (ปรับปรุงใหม่)
// =============================================
async function login() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const role = document.getElementById('role').value;

    if (!username || !password) {
        alert('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
        return;
    }

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                username,
                password,
                role
            })
        });

        // ตรวจสอบสถานะการตอบสนอง
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Server responded with:', errorText);
            throw new Error(errorText || 'Login failed');
        }

        // ตรวจสอบว่ามีข้อมูลใน response หรือไม่
        const responseText = await response.text();
        if (!responseText) {
            throw new Error('Empty response from server');
        }

        // พยายามแปลงเป็น JSON
        let data;
        try {
            data = JSON.parse(responseText);
        } catch (e) {
            console.error('Failed to parse JSON:', e);
            throw new Error('Invalid server response');
        }

        // บันทึกข้อมูลผู้ใช้
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        localStorage.setItem('token', data.token);

        // Redirect ไปยังหน้า Dashboard
        window.location.href = 'index.html';

    } catch (error) {
        console.error('Login error:', error);
        alert('เกิดข้อผิดพลาด: ' + error.message);
    }
}

// =============================================
// ฟังก์ชันโหลดหน้าต่างตามบทบาท
// =============================================
function loadRoleSpecificDashboard() {
    closeAllModals();

    if (currentUser.role === 'teacher') {
        loadTeacherDashboard();
    } else if (currentUser.role === 'parent') {
        loadParentDashboard();
    } else if (currentUser.role === 'driver') {
        loadDriverDashboard();
    }

    initApp();
}

function updateUserUI() {
    if (currentUser) {
        const roleName = {
            'teacher': 'คุณครู',
            'parent': 'ผู้ปกครอง',
            'driver': 'คนขับรถ'
        }[currentUser.role] || currentUser.role;

        document.getElementById('current-role').textContent = roleName;
        document.getElementById('user-avatar').src = 'default-avatar.png';
    }
}

// ฟังก์ชันช่วยเหลือสำหรับดึงข้อมูลผู้ใช้จากฐานข้อมูล
function getUserByUsername(username) {
    return new Promise((resolve, reject) => {
        db.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

// เพิ่มที่ส่วนท้ายของไฟล์
function handleRouting() {
    const path = window.location.pathname;

    if (path.includes('/teacher')) {
        if (currentUser.role !== 'teacher') {
            window.location.href = '/';
        }
        loadTeacherDashboard();
    }
    else if (path.includes('/parent')) {
        if (currentUser.role !== 'parent') {
            window.location.href = '/';
        }
        loadParentDashboard();
    }
    else if (path.includes('/driver')) {
        if (currentUser.role !== 'driver') {
            window.location.href = '/';
        }
        loadDriverDashboard();
    }
}

// เรียกใช้ในฟังก์ชัน loadRoleSpecificDashboard
function loadRoleSpecificDashboard() {
    closeAllModals();
    handleRouting(); // ตรวจสอบเส้นทาง

    // ถ้าไม่มีเส้นทางเฉพาะ ให้โหลดตามบทบาท
    if (!window.location.pathname.includes('/teacher') &&
        !window.location.pathname.includes('/parent') &&
        !window.location.pathname.includes('/driver')) {

        if (currentUser.role === 'teacher') {
            loadTeacherDashboard();
        } else if (currentUser.role === 'parent') {
            loadParentDashboard();
        } else if (currentUser.role === 'driver') {
            loadDriverDashboard();
        }
    }

    initApp();
}

// ตรวจสอบการล็อกอินก่อนแสดงหน้า
function checkAuth() {
    const loggedInUser = localStorage.getItem('loggedInUser');
    if (!loggedInUser && !window.location.pathname.includes('/index')) {
        window.location.href = '/index.html';
    }
}

// เรียกใช้เมื่อหน้าเว็บโหลด
document.addEventListener('DOMContentLoaded', function () {
    checkAuth();
    checkLoginStatus();
});

// เพิ่ม middleware สำหรับตรวจสอบการล็อกอิน
app.use((req, res, next) => {
    // อนุญาตให้เข้าถึงหน้า login และ register ได้โดยไม่ต้องล็อกอิน
    if (req.path === '/api/login' || req.path === '/api/register' ||
        req.path === '/login.html' || req.path === '/register.html') {
        return next();
    }

    // ตรวจสอบ token สำหรับ API อื่นๆ
    const token = req.headers.authorization;
    if (!token) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    // ในระบบจริงควรตรวจสอบ token ด้วย JWT หรือวิธีอื่นๆ
    next();
});

// เพิ่ม route สำหรับ serve ไฟล์ HTML
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/public/index.html');
});

app.get('/login.html', (req, res) => {
    res.sendFile(__dirname + '/public/login.html');
});

app.get('/register.html', (req, res) => {
    res.sendFile(__dirname + '/public/register.html');
});

// Serve static files
app.use(express.static('public'));