/* Final portal script (updated for student UX)
   - Adds per-student "hide assignment after submit" and manual "remove" (hide)
   - Groups student assignments by subject and shows last submission date
   - "View Completed" modal to view submitted file, grade and feedback
   - All original teacher logic unchanged
*/

/* ======= Helpers & Storage ======= */
const $ = id => document.getElementById(id);
const toast = txt => {
  const T = $('toast'); T.innerText = txt; T.style.display = 'block';
  setTimeout(() => T.style.display = 'none', 2200);
};

const load = (k, fallback) => JSON.parse(localStorage.getItem(k) || JSON.stringify(fallback));
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

let teachers = load('teachers', {});    // teachers[username] = {title, name, username, subject, pass}
let students = load('students', {});    // students[roll] = {name, roll, pass}
let assignments = load('assignments', []); // assignments array
let submissions = load('submissions', []); // submissions array
let grades = load('grades', {}); // grades[submissionId] = {grade, feedback}

/* New: per-student hidden assignments (assignment ids) */
let hiddenByStudent = load('hiddenByStudent', {}); // { roll: [assignmentId,...] }

/* session */
let currentUser = null;
let currentRole = null;

/* ======= UI elements ======= */
const authPane = $('authPane'), teacherPane = $('teacherPane'), studentPane = $('studentPane');
const welcomeText = $('welcomeText'), logoutBtn = $('logoutBtn');

/* ======= Auth: role toggle show fields ======= */
const roleRadios = document.querySelectorAll('input[name="role"]');
const teacherRegisterFields = $('teacherRegisterFields');
const studentRegisterFields = $('studentRegisterFields');

roleRadios.forEach(r => r.addEventListener('change', () => {
  const val = document.querySelector('input[name="role"]:checked').value;
  if (val === 'teacher') { teacherRegisterFields.style.display = 'block'; studentRegisterFields.style.display = 'none'; }
  else { teacherRegisterFields.style.display = 'none'; studentRegisterFields.style.display = 'block'; }
}));
/* initialize */
document.querySelector('input[name="role"]:checked').dispatchEvent(new Event('change'));

/* ======= Registration ======= */
$('registerForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const role = document.querySelector('input[name="role"]:checked').value;
  if (role === 'teacher') {
    const title = $('teacherTitle').value.trim();
    const name = $('regTeacherName').value.trim();
    const username = $('regTeacherUsername').value.trim();
    const subject = $('regTeacherSubject').value.trim();
    const pass = $('regTeacherPass').value, conf = $('regTeacherConfirm').value;
    if (!name || !username || !pass) return toast('Please complete all teacher fields');
    if (pass !== conf) return toast('Passwords do not match');
    if (teachers[username]) return toast('Teacher username already exists');
    teachers[username] = { title, name, username, subject, pass };
    save('teachers', teachers);
    $('registerForm').reset();
    document.querySelector('input[name="role"][value="teacher"]').checked = true;
    toast('✅ Teacher registered');
  } else {
    const name = $('regStudentName').value.trim();
    const roll = $('regStudentRoll').value.trim();
    const pass = $('regStudentPass').value, conf = $('regStudentConfirm').value;
    if (!name || !roll || !pass) return toast('Please complete all student fields');
    if (pass !== conf) return toast('Passwords do not match');
    if (students[roll]) return toast('Roll no already registered');
    students[roll] = { name, roll, pass };
    save('students', students);
    $('registerForm').reset();
    document.querySelector('input[name="role"][value="student"]').checked = true;
    toast('✅ Student registered');
  }
});

/* ======= Login ======= */
$('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const role = document.querySelector('input[name="role"]:checked').value;
  const id = $('loginId').value.trim();
  const pass = $('loginPass').value;
  if (role === 'teacher') {
    if (teachers[id] && teachers[id].pass === pass) {
      currentUser = teachers[id]; currentRole = 'teacher';
      onLogin();
    } else toast('Invalid teacher credentials');
  } else {
    if (students[id] && students[id].pass === pass) {
      currentUser = students[id]; currentRole = 'student';
      onLogin();
    } else toast('Invalid student credentials');
  }
});

/* ======= On Login / Logout ======= */
function showPanel(panel) {
  authPane.classList.remove('active');
  teacherPane.classList.remove('active');
  studentPane.classList.remove('active');
  panel.classList.add('active');
}

function onLogin() {
  welcomeText.innerText = currentRole === 'teacher' ? `${currentUser.title} ${currentUser.name}` : `${currentUser.name} (${currentUser.roll})`;
  logoutBtn.style.display = 'inline-block';
  if (currentRole === 'teacher') {
    showPanel(teacherPane);
    renderTeacherUI();
  } else {
    showPanel(studentPane);
    renderStudentUI();
  }
  toast('Logged in ✅');
}

logoutBtn.addEventListener('click', () => {
  currentUser = null; currentRole = null;
  welcomeText.innerText = '';
  logoutBtn.style.display = 'none';
  showPanel(authPane);
});

/* ======= Assignment creation (teacher) ======= */
$('assignmentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (currentRole !== 'teacher') return toast('Only teachers can create assignments');

  // read class + year selects and combine into a single string used by existing code
  const subject = $('asgSubject').value.trim();
  const clsSelect = $('asgClass').value.trim();
  const yearSelect = $('asgYear').value.trim();
  const cls = clsSelect && yearSelect ? `${clsSelect} ${yearSelect} Year` : (clsSelect || yearSelect || '');
  const section = $('asgSection').value.trim();
  const due = $('asgDue').value;
  const fileInput = $('asgFile');
  let fileName = '', fileData = null, fileHash = null, fileTextSig = null;

  if (fileInput.files && fileInput.files[0]) {
    const f = fileInput.files[0];
    fileName = f.name;
    const arr = await f.arrayBuffer();
    fileData = await toDataURL(f);
    fileHash = await sha256Hex(arr);
    if (isTextFile(f)) fileTextSig = textSignature(new TextDecoder().decode(arr));
  }

  const id = uid();
  const teacherDisplay = `${currentUser.title} ${currentUser.name}`;
  const asg = { id, subject, class: cls, section, dueDate: due, teacherId: currentUser.username || currentUser.roll || currentUser.name, teacherDisplay, fileName, fileData, fileHash, fileTextSig, createdAt: Date.now() };
  assignments.push(asg);
  save('assignments', assignments);
  $('assignmentForm').reset();
  toast('Assignment created ✅');
  renderTeacherUI();
  renderStudentUI();
});

/* teacher clear demo data */
$('clearAllBtn').addEventListener('click', () => {
  if (!confirm('Clear all assignments, submissions and grades?')) return;
  assignments = []; submissions = []; grades = {}; hiddenByStudent = {};
  save('assignments', assignments); save('submissions', submissions); save('grades', grades); save('hiddenByStudent', hiddenByStudent);
  renderTeacherUI(); renderStudentUI();
  toast('Demo data cleared');
});

/* ======= Submission (student) ======= */
$('submissionForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (currentRole !== 'student') return toast('Only students can submit');
  const sel = $('subAssignmentSelect').value;
  const asgId = sel;
  const f = $('subFile').files[0];
  if (!asgId || !f) return toast('Select assignment and file');
  const arr = await f.arrayBuffer();
  const dataURL = await toDataURL(f);
  const hash = await sha256Hex(arr);
  let textSig = null;
  if (isTextFile(f)) textSig = textSignature(new TextDecoder().decode(arr));

  const hideAfter = $('subHideAfter') && $('subHideAfter').checked;

  const sub = {
    id: uid(),
    assignmentId: asgId,
    studentName: currentUser.name,
    roll: currentUser.roll,
    fileName: f.name,
    fileData: dataURL,
    hash,
    textSig: textSig ? Array.from(textSig) : null,
    ts: Date.now()
  };
  submissions.push(sub);
  save('submissions', submissions);

  // if student requested hide after submit, mark it hidden for this student
  if (hideAfter) {
    if (!hiddenByStudent[currentUser.roll]) hiddenByStudent[currentUser.roll] = [];
    hiddenByStudent[currentUser.roll].push(asgId);
    // dedupe
    hiddenByStudent[currentUser.roll] = Array.from(new Set(hiddenByStudent[currentUser.roll]));
    save('hiddenByStudent', hiddenByStudent);
  }

  // check duplicates
  checkDuplicatesAndNotify(sub);
  $('submissionForm').reset();
  toast('Submitted ✅');
  renderTeacherUI(); renderStudentUI();
});

/* ======= Duplicate detection ======= */
function checkDuplicatesAndNotify(newSub) {
  submissions.forEach(s => {
    if (s.id === newSub.id) return;
    if (s.assignmentId !== newSub.assignmentId) return;
    // exact hash
    if (s.hash && newSub.hash && s.hash === newSub.hash && s.roll !== newSub.roll) {
      notifyTeacher(`Exact duplicate detected: ${s.studentName} & ${newSub.studentName} submitted same file (${newSub.fileName})`, 'danger');
    }
    // text similarity
    if (s.textSig && newSub.textSig) {
      const j = jaccard(new Set(s.textSig), new Set(newSub.textSig));
      if (j > 0.85 && s.roll !== newSub.roll) notifyTeacher(`High text similarity (${Math.round(j * 100)}%) between ${s.studentName} & ${newSub.studentName}`, 'danger');
      else if (j > 0.6 && s.roll !== newSub.roll) notifyTeacher(`Moderate similarity (${Math.round(j * 100)}%) between ${s.studentName} & ${newSub.studentName}`, 'warn');
    }
  });
}

/* ======= Teacher: render UI & manage submissions ======= */
function renderTeacherUI() {
  // show teacher pane already visible
  populateFilters();
  renderSubmissionsTable();
}

/* populate filter selects */
function populateFilters() {
  const fClass = $('filterClass'), fSection = $('filterSection'), fSubject = $('filterSubject');
  const classes = Array.from(new Set(assignments.map(a => a.class))).sort();
  const sections = Array.from(new Set(assignments.map(a => a.section))).sort();
  const subjects = Array.from(new Set(assignments.map(a => a.subject))).sort();
  fClass.innerHTML = `<option value="">All Classes</option>` + classes.map(c => `<option>${c}</option>`).join('');
  fSection.innerHTML = `<option value="">All Sections</option>` + sections.map(s => `<option>${s}</option>`).join('');
  fSubject.innerHTML = `<option value="">All Subjects</option>` + subjects.map(s => `<option>${s}</option>`).join('');
}

/* render submissions table */
function renderSubmissionsTable() {
  const tbody = document.querySelector('#subTable tbody');
  tbody.innerHTML = '';
  const fc = $('filterClass').value, fs = $('filterSection').value, fsub = $('filterSubject').value;
  submissions.forEach(s => {
    const asg = assignments.find(a => a.id === s.assignmentId);
    if (!asg) return;
    if (fc && asg.class !== fc) return;
    if (fs && asg.section !== fs) return;
    if (fsub && asg.subject !== fsub) return;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${s.studentName}</td>
      <td>${s.roll}</td>
      <td>${asg.class}</td>
      <td>${asg.subject}</td>
      <td></td>
      <td></td>
      <td></td>
      <td></td>
      <td></td>
    `;
    // file / open button
    const tdFile = tr.children[4];
    const openBtn = document.createElement('button'); openBtn.className = 'btn ghost'; openBtn.innerText = s.fileName || 'Open';
    openBtn.onclick = () => window.open(s.fileData, '_blank');
    tdFile.appendChild(openBtn);

    // similarity (best match)
    const tdSim = tr.children[5];
    let best = 0, bestBy = '';
    submissions.forEach(o => {
      if (o.id === s.id) return;
      if (o.assignmentId !== s.assignmentId) return;
      if (o.hash && s.hash && o.hash === s.hash) { best = 1; bestBy = o.studentName; }
      else if (o.textSig && s.textSig) {
        const j = jaccard(new Set(o.textSig), new Set(s.textSig));
        if (j > best) { best = j; bestBy = o.studentName; }
      }
    });
    if (best === 1) tdSim.innerText = `Exact with ${bestBy}`;
    else if (best > 0.6) tdSim.innerText = `${Math.round(best * 100)}% vs ${bestBy}`;
    else tdSim.innerText = '-';

    // grade select
    const tdGrade = tr.children[6];
    const sel = document.createElement('select');
    sel.innerHTML = `<option value="">--</option><option>A</option><option>B</option><option>C</option><option>F</option>`;
    if (grades[s.id] && grades[s.id].grade) sel.value = grades[s.id].grade;
    sel.onchange = () => {
      if (!grades[s.id]) grades[s.id] = {};
      grades[s.id].grade = sel.value;
      save('grades', grades);
      renderStudentUI(); // update student view
    };
    tdGrade.appendChild(sel);

    // feedback input
    const tdFb = tr.children[7];
    const fb = document.createElement('input'); fb.type = 'text'; fb.placeholder = 'Feedback...';
    fb.value = grades[s.id] ? (grades[s.id].feedback || '') : '';
    fb.onchange = () => {
      if (!grades[s.id]) grades[s.id] = {};
      grades[s.id].feedback = fb.value;
      save('grades', grades);
      renderStudentUI();
    };
    tdFb.appendChild(fb);

    // action: delete
    const tdAct = tr.children[8];
    const del = document.createElement('button'); del.className = 'btn ghost'; del.innerText = 'Delete';
    del.onclick = () => {
      if (!confirm('Delete this submission?')) return;
      submissions = submissions.filter(x => x.id !== s.id);
      delete grades[s.id];
      save('submissions', submissions); save('grades', grades);
      renderSubmissionsTable(); renderStudentUI(); toast('Submission removed');
    };
    tdAct.appendChild(del);

    tbody.appendChild(tr);
  });
}

/* notify area for teacher */
function notifyTeacher(msg, type = 'info') {
  const n = document.createElement('div'); n.className = 'notice'; n.innerText = msg;
  $('notifications').prepend(n);
  setTimeout(() => n.remove(), 7000);
}

/* ======= Student UI (enhanced) ======= */

/* Helper: check if an assignment is hidden for current student */
function isHiddenForStudent(asgId, roll) {
  if (!roll) return false;
  const arr = hiddenByStudent[roll] || [];
  return arr.includes(asgId);
}

/* Hide assignment for current student (manual remove) */
function hideAssignmentForStudent(asgId, roll) {
  if (!roll) return;
  if (!hiddenByStudent[roll]) hiddenByStudent[roll] = [];
  hiddenByStudent[roll].push(asgId);
  hiddenByStudent[roll] = Array.from(new Set(hiddenByStudent[roll]));
  save('hiddenByStudent', hiddenByStudent);
  renderStudentUI();
}

/* Render student UI grouped by subject */
function renderStudentUI() {
  // fill assignment select (used by submission form)
  const sel = $('subAssignmentSelect');
  sel.innerHTML = '';
  assignments.forEach(a => {
    sel.innerHTML += `<option value="${a.id}">${a.subject} — ${a.class}${a.section ? ' ' + a.section : ''} (Due: ${a.dueDate || '—'})</option>`;
  });

  // show current student inputs if logged in
  if (currentRole === 'student') {
    $('subStudentName').value = currentUser.name;
    $('subRoll').value = currentUser.roll;
    renderGradesForStudent(currentUser.roll);
  } else {
    $('subStudentName').value = '';
    $('subRoll').value = '';
  }

  // Build grouped-by-subject UI
  const container = $('studentAssignmentsContainer');
  container.innerHTML = '';

  // get subjects in assignments (preserve order)
  const subjects = Array.from(new Set(assignments.map(a => a.subject))).filter(Boolean);
  if (subjects.length === 0) {
    container.innerHTML = `<div class="note">No assignments available yet.</div>`;
    return;
  }

  const roll = currentUser ? currentUser.roll : null;
  subjects.forEach(subject => {
    // subject header
    const sectionCard = document.createElement('div');
    sectionCard.className = 'card';
    sectionCard.style.marginBottom = '14px';

    const title = document.createElement('div');
    title.innerHTML = `<strong style="font-size:16px">${subject}</strong>`;
    sectionCard.appendChild(title);

    // table for this subject
    const tableWrap = document.createElement('div');
    tableWrap.className = 'table-wrap';
    const tbl = document.createElement('table');
    tbl.style.marginTop = '10px';
    const thead = document.createElement('thead');
    thead.innerHTML = `<tr><th>Assignment</th><th>Class</th><th>Section</th><th>Due</th><th>Last submission</th><th>Status</th><th>Action</th></tr>`;
    tbl.appendChild(thead);
    const tbody = document.createElement('tbody');

    // filter assignments by subject
    const list = assignments.filter(a => a.subject === subject);
    list.forEach(a => {
      // skip if hidden for this student
      if (isHiddenForStudent(a.id, roll)) return;

      // compute last submission date for this assignment (global)
      const subsForAsg = submissions.filter(s => s.assignmentId === a.id);
      const lastTs = subsForAsg.length ? Math.max(...subsForAsg.map(x => x.ts)) : null;
      const lastSubText = lastTs ? new Date(lastTs).toLocaleString() : '—';

      // check if current student submitted
      const mySub = submissions.find(s => s.assignmentId === a.id && s.roll === roll);

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="max-width:260px">${a.fileName ? `<strong>${a.fileName}</strong><div style="color:var(--muted);font-size:13px">${a.teacherDisplay || '—'}</div>` : `<strong>${a.subject}</strong>`}</td>
        <td>${a.class || '—'}</td>
        <td>${a.section || '—'}</td>
        <td>${a.dueDate || '—'}</td>
        <td>${lastSubText}</td>
        <td></td>
        <td></td>
      `;

      // status cell: Submit / Submitted (view)
      const tdStatus = tr.children[5];
      if (mySub) {
        const btn = document.createElement('button');
        btn.className = 'btn ghost';
        btn.innerText = 'Submitted';
        btn.onclick = () => openSubmissionModal(mySub.id);
        tdStatus.appendChild(btn);
      } else {
        const btn = document.createElement('button');
        btn.className = 'btn primary';
        btn.innerText = 'Submit';
        btn.onclick = () => {
          // set the select and scroll to submission form
          $('subAssignmentSelect').value = a.id;
          window.scrollTo({ top: $('submissionForm').getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
          // also focus file input
          const fileInput = $('subFile');
          fileInput && fileInput.focus();
        };
        tdStatus.appendChild(btn);
      }

      // actions cell: download teacher file, remove (hide) assignment for this student
      const tdAct = tr.children[6];
      if (a.fileData) {
        const dwn = document.createElement('button');
        dwn.className = 'btn ghost';
        dwn.innerText = 'Download';
        dwn.onclick = () => window.open(a.fileData, '_blank');
        tdAct.appendChild(dwn);
      }
      const rem = document.createElement('button');
      rem.className = 'btn ghost';
      rem.style.marginLeft = '8px';
      rem.innerText = 'Remove';
      rem.onclick = () => {
        if (!confirm('Hide this assignment for you? You can restore by clearing local data.')) return;
        hideAssignmentForStudent(a.id, roll);
        toast('Assignment hidden for you');
      };
      tdAct.appendChild(rem);

      tbody.appendChild(tr);
    });

    tbl.appendChild(tbody);
    tableWrap.appendChild(tbl);
    sectionCard.appendChild(tableWrap);
    container.appendChild(sectionCard);
  });
}

/* open modal to view a submission by id */
function openSubmissionModal(subId) {
  const modal = $('submissionModal');
  const body = $('modalBody');
  const title = $('modalTitle');
  const sub = submissions.find(s => s.id === subId);
  if (!sub) { toast('Submission not found'); return; }
  const asg = assignments.find(a => a.id === sub.assignmentId) || {};
  title.innerText = `${asg.subject || 'Assignment'} — ${asg.class || ''}${asg.section ? ' ' + asg.section : ''}`;
  // find grade for this submission (if any)
  const g = grades[sub.id] ? (grades[sub.id].grade || '-') : '-';
  const f = grades[sub.id] ? (grades[sub.id].feedback || '-') : '-';
  const submittedAt = new Date(sub.ts).toLocaleString();

  body.innerHTML = `
    <div style="display:flex;gap:12px;flex-direction:column">
      <div><strong>Student:</strong> ${sub.studentName} • <strong>Roll:</strong> ${sub.roll}</div>
      <div><strong>File:</strong> ${sub.fileName ? `<a href="${sub.fileData}" target="_blank" rel="noopener">Open / Download</a>` : '—'}</div>
      <div><strong>Submitted at:</strong> ${submittedAt}</div>
      <div style="display:flex;gap:12px;margin-top:8px">
        <div><strong>Grade:</strong> ${g}</div>
        <div><strong>Feedback:</strong> ${f}</div>
      </div>
    </div>
  `;

  modal.style.display = 'flex';
  $('modalClose').onclick = () => modal.style.display = 'none';
}

/* render grades table for student */
function renderGradesForStudent(roll) {
  const tbody = $('gradesTable').querySelector('tbody');
  tbody.innerHTML = '';
  submissions.filter(s => s.roll === roll).forEach(s => {
    const asg = assignments.find(a => a.id === s.assignmentId) || {};
    const g = grades[s.id] ? grades[s.id].grade || '' : '';
    const f = grades[s.id] ? grades[s.id].feedback || '' : '';
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${asg.subject || '—'} (${asg.class || ''}${asg.section ? '-' + asg.section : ''})</td><td>${g || '-'}</td><td>${f || '-'}</td>`;
    tbody.appendChild(tr);
  });
}

/* ======= Utilities: IDs, DataURL, SHA, text signature, jaccard ======= */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function toDataURL(file) { return new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file); }); }
async function sha256Hex(buffer) {
  const hash = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}
function isTextFile(file) {
  return file.type.startsWith('text') || /\.(txt|md|csv|json|xml|html?)$/i.test(file.name);
}
function textSignature(text) {
  if (!text) return null;
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  return new Set(words);
}
function jaccard(setA, setB) {
  if (!setA || !setB) return 0;
  const a = Array.from(setA);
  const b = new Set(setB);
  const inter = a.filter(x => b.has(x)).length;
  const union = new Set([...a, ...Array.from(b)]).size;
  return union === 0 ? 0 : inter / union;
}

/* ======= Filters listeners ======= */
$('filterClass').addEventListener('change', renderSubmissionsTable);
$('filterSection').addEventListener('change', renderSubmissionsTable);
$('filterSubject').addEventListener('change', renderSubmissionsTable);

/* ======= Initial render on page load ======= */
function init() {
  // load persisted
  teachers = load('teachers', teachers);
  students = load('students', students);
  assignments = load('assignments', assignments);
  submissions = load('submissions', submissions);
  grades = load('grades', grades);
  hiddenByStudent = load('hiddenByStudent', hiddenByStudent);

  // ensure panels default to auth visible
  showPanel(authPane);
}
init();

/* quick helper: View Completed button opens modal with student's last submission (if any) */
$('viewCompletedBtn')?.addEventListener('click', () => {
  if (currentRole !== 'student') return toast('Login as student to view completed assignments');
  const mySubs = submissions.filter(s => s.roll === currentUser.roll);
  if (!mySubs.length) return toast('No completed assignments yet');
  // open the most recent submission
  const latest = mySubs.reduce((a,b) => a.ts > b.ts ? a : b, mySubs[0]);
  openSubmissionModal(latest.id);
});
