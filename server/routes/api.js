const express = require('express');
const crypto = require('crypto');
const db = require('../db');

const router = express.Router();

const uid = () => crypto.randomBytes(6).toString('hex');
const now = () => new Date().toISOString();

const ROLE_STATUSES = ['Open', 'On Hold', 'Filled', 'Closed'];
const STAGES = ['Sourced', 'Contacted', 'Screening', 'Interviewing', 'Offer', 'Hired', 'Rejected'];

// ---- Bootstrap: everything the SPA needs on load ----
router.get('/bootstrap', (req, res) => {
  const roles = db.prepare('SELECT * FROM roles').all();
  const candidates = db.prepare('SELECT * FROM candidates').all();
  const notes = db.prepare('SELECT * FROM candidate_notes ORDER BY date DESC').all();
  const generalNotes = db.prepare('SELECT * FROM general_notes ORDER BY date DESC').all();

  const notesByCandidate = {};
  for (const n of notes) {
    (notesByCandidate[n.candidateId] ||= []).push({ id: n.id, text: n.text, date: n.date });
  }
  for (const c of candidates) c.notes = notesByCandidate[c.id] || [];

  res.json({ roles, candidates, generalNotes });
});

// ---- Roles ----
router.post('/roles', (req, res) => {
  const { title, department, hiringManager, status, headcount, openedDate } = req.body || {};
  if (!title || !String(title).trim()) return res.status(400).json({ error: 'Role title is required.' });
  const finalStatus = ROLE_STATUSES.includes(status) ? status : 'Open';

  const role = {
    id: uid(),
    title: String(title).trim(),
    department: department || null,
    hiringManager: hiringManager || null,
    status: finalStatus,
    headcount: parseInt(headcount, 10) || 1,
    openedDate: openedDate || null,
  };
  db.prepare(`INSERT INTO roles (id, title, department, hiringManager, status, headcount, openedDate)
              VALUES (@id, @title, @department, @hiringManager, @status, @headcount, @openedDate)`).run(role);
  res.status(201).json(role);
});

router.put('/roles/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM roles WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Role not found.' });

  const { title, department, hiringManager, status, headcount, openedDate } = req.body || {};
  if (!title || !String(title).trim()) return res.status(400).json({ error: 'Role title is required.' });
  const finalStatus = ROLE_STATUSES.includes(status) ? status : existing.status;

  const role = {
    id: req.params.id,
    title: String(title).trim(),
    department: department || null,
    hiringManager: hiringManager || null,
    status: finalStatus,
    headcount: parseInt(headcount, 10) || 1,
    openedDate: openedDate || null,
  };
  db.prepare(`UPDATE roles SET title=@title, department=@department, hiringManager=@hiringManager,
              status=@status, headcount=@headcount, openedDate=@openedDate WHERE id=@id`).run(role);
  res.json(role);
});

router.delete('/roles/:id', (req, res) => {
  db.prepare('UPDATE candidates SET roleId = NULL WHERE roleId = ?').run(req.params.id);
  const info = db.prepare('DELETE FROM roles WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Role not found.' });
  res.json({ ok: true });
});

// ---- Candidates ----
router.post('/candidates', (req, res) => {
  const { name, email, phone, roleId, location, source, stage } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Candidate name is required.' });
  const finalStage = STAGES.includes(stage) ? stage : 'Sourced';
  const timestamp = now();

  const candidate = {
    id: uid(),
    name: String(name).trim(),
    email: email || null,
    phone: phone || null,
    roleId: roleId || null,
    location: location || null,
    source: source || null,
    stage: finalStage,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  db.prepare(`INSERT INTO candidates (id, name, email, phone, roleId, location, source, stage, createdAt, updatedAt)
              VALUES (@id, @name, @email, @phone, @roleId, @location, @source, @stage, @createdAt, @updatedAt)`).run(candidate);
  res.status(201).json({ ...candidate, notes: [] });
});

router.put('/candidates/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM candidates WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Candidate not found.' });

  const { name, email, phone, roleId, location, source, stage } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Candidate name is required.' });
  const finalStage = STAGES.includes(stage) ? stage : existing.stage;

  const candidate = {
    id: req.params.id,
    name: String(name).trim(),
    email: email || null,
    phone: phone || null,
    roleId: roleId || null,
    location: location || null,
    source: source || null,
    stage: finalStage,
    updatedAt: now(),
  };
  db.prepare(`UPDATE candidates SET name=@name, email=@email, phone=@phone, roleId=@roleId,
              location=@location, source=@source, stage=@stage, updatedAt=@updatedAt WHERE id=@id`).run(candidate);
  res.json(candidate);
});

router.delete('/candidates/:id', (req, res) => {
  const info = db.prepare('DELETE FROM candidates WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Candidate not found.' });
  res.json({ ok: true });
});

router.patch('/candidates/:id/stage', (req, res) => {
  const existing = db.prepare('SELECT * FROM candidates WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Candidate not found.' });
  const { stage } = req.body || {};
  if (!STAGES.includes(stage)) return res.status(400).json({ error: 'Invalid stage.' });

  const updatedAt = now();
  db.prepare('UPDATE candidates SET stage = ?, updatedAt = ? WHERE id = ?').run(stage, updatedAt, req.params.id);
  res.json({ id: req.params.id, stage, updatedAt });
});

// ---- Candidate notes ----
router.post('/candidates/:id/notes', (req, res) => {
  const candidate = db.prepare('SELECT * FROM candidates WHERE id = ?').get(req.params.id);
  if (!candidate) return res.status(404).json({ error: 'Candidate not found.' });
  const { text } = req.body || {};
  if (!text || !String(text).trim()) return res.status(400).json({ error: 'Note text is required.' });

  const note = { id: uid(), candidateId: req.params.id, text: String(text).trim(), date: now() };
  db.prepare('INSERT INTO candidate_notes (id, candidateId, text, date) VALUES (@id, @candidateId, @text, @date)').run(note);
  db.prepare('UPDATE candidates SET updatedAt = ? WHERE id = ?').run(note.date, req.params.id);
  res.status(201).json(note);
});

// ---- General notes ----
router.post('/general-notes', (req, res) => {
  const { text } = req.body || {};
  if (!text || !String(text).trim()) return res.status(400).json({ error: 'Note text is required.' });
  const note = { id: uid(), text: String(text).trim(), date: now() };
  db.prepare('INSERT INTO general_notes (id, text, date) VALUES (@id, @text, @date)').run(note);
  res.status(201).json(note);
});

router.delete('/general-notes/:id', (req, res) => {
  const info = db.prepare('DELETE FROM general_notes WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Note not found.' });
  res.json({ ok: true });
});

module.exports = router;
