import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix 1: Properly close the PM View-Only ternary in auditee_response
old_auditee_block = """                ) : (
                  <div style={st.decisionGrid}>
                  <div style={st.acceptCard} onClick={handleAuditeeAccept}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}>✅</div>
                    <div style={{ fontWeight: 700, color: "#2e7d32" }}>Accept &amp; Confirm</div>
                    <div style={{ fontSize: 12, color: "#5a6a7a", marginTop: 4 }}>
                      Dates are acceptable. Schedule confirmed!
                    </div>
                  </div>
                  <div style={st.rejectCard}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}> </div>
                    <div style={{ fontWeight: 700, color: "#e65100" }}>Request Date Change</div>
                    <div style={{ fontSize: 12, color: "#5a6a7a", marginTop: 4 }}>
                      Propose alternate dates below.
                    </div>
                    <div style={st.dateRow}>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>New Start <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={propStart}
                          onChange={e => setPropStart(e.target.value)} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>New End <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={propEnd}
                          onChange={e => setPropEnd(e.target.value)} />
                      </div>
                    </div>
                    <input style={{ ...st.mInput, marginTop: 8 }}
                      placeholder="Reason for change (optional)"
                      value={changeReason}
                      onChange={e => setChangeReason(e.target.value)} />
                    {modalError && <p style={st.errMsg}>{modalError}</p>}
                    <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%" }}
                      onClick={handleAuditeeRequestChange}>
                      Submit Date Change Request →
                    </button>
                  </div>
                </div>"""

new_auditee_block = """                ) : (
                  <div style={st.decisionGrid}>
                  <div style={st.acceptCard} onClick={handleAuditeeAccept}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}>✅</div>
                    <div style={{ fontWeight: 700, color: "#2e7d32" }}>Accept &amp; Confirm</div>
                    <div style={{ fontSize: 12, color: "#5a6a7a", marginTop: 4 }}>
                      Dates are acceptable. Schedule confirmed!
                    </div>
                  </div>
                  <div style={st.rejectCard}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}> </div>
                    <div style={{ fontWeight: 700, color: "#e65100" }}>Request Date Change</div>
                    <div style={{ fontSize: 12, color: "#5a6a7a", marginTop: 4 }}>
                      Propose alternate dates below.
                    </div>
                    <div style={st.dateRow}>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>New Start <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={propStart}
                          onChange={e => setPropStart(e.target.value)} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>New End <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={propEnd}
                          onChange={e => setPropEnd(e.target.value)} />
                      </div>
                    </div>
                    <input style={{ ...st.mInput, marginTop: 8 }}
                      placeholder="Reason for change (optional)"
                      value={changeReason}
                      onChange={e => setChangeReason(e.target.value)} />
                    {modalError && <p style={st.errMsg}>{modalError}</p>}
                    <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%" }}
                      onClick={handleAuditeeRequestChange}>
                      Submit Date Change Request →
                    </button>
                  </div>
                </div>
                )}"""

if old_auditee_block in content:
    content = content.replace(old_auditee_block, new_auditee_block)

# Fix 2: Properly close the PM View-Only ternary in auditor_review
old_auditor_review_block = """                ) : (
                  <div style={st.decisionGrid}>
                  <div style={st.acceptCard} onClick={handleAuditorAcceptChange}>
                    <div style={{ fontSize: 24, marginBottom: 8 }}>✅</div>
                    <div style={{ fontWeight: 700, color: "#2e7d32" }}>Accept Changes</div>
                    <div style={{ fontSize: 11, color: "#5a6a7a", marginTop: 4 }}>
                      Move audit to requested dates.
                    </div>
                  </div>
                  <div style={st.rejectCard}>
                    <div style={{ fontSize: 24, marginBottom: 8 }}>🔄</div>
                    <div style={{ fontWeight: 700, color: "#e65100" }}>Revise Dates</div>
                    <div style={{ fontSize: 11, color: "#5a6a7a", marginTop: 4 }}>
                      Set alternate dates and send back.
                    </div>
                    <div style={{ ...st.dateRow, marginTop: 12 }}>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>Start <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={revStart}
                          onChange={e => setRevStart(e.target.value)} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>End <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={revEnd}
                          onChange={e => setRevEnd(e.target.value)} />
                      </div>
                    </div>
                    {modalError && <p style={st.errMsg}>{modalError}</p>}
                    <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%" }}
                      onClick={handleAuditorRejectChange}>
                      Save &amp; Notify Auditee →
                    </button>
                  </div>
                </div>"""

new_auditor_review_block = """                ) : (
                  <div style={st.decisionGrid}>
                  <div style={st.acceptCard} onClick={handleAuditorAcceptChange}>
                    <div style={{ fontSize: 24, marginBottom: 8 }}>✅</div>
                    <div style={{ fontWeight: 700, color: "#2e7d32" }}>Accept Changes</div>
                    <div style={{ fontSize: 11, color: "#5a6a7a", marginTop: 4 }}>
                      Move audit to requested dates.
                    </div>
                  </div>
                  <div style={st.rejectCard}>
                    <div style={{ fontSize: 24, marginBottom: 8 }}>🔄</div>
                    <div style={{ fontWeight: 700, color: "#e65100" }}>Revise Dates</div>
                    <div style={{ fontSize: 11, color: "#5a6a7a", marginTop: 4 }}>
                      Set alternate dates and send back.
                    </div>
                    <div style={{ ...st.dateRow, marginTop: 12 }}>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>Start <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={revStart}
                          onChange={e => setRevStart(e.target.value)} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>End <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={revEnd}
                          onChange={e => setRevEnd(e.target.value)} />
                      </div>
                    </div>
                    {modalError && <p style={st.errMsg}>{modalError}</p>}
                    <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%" }}
                      onClick={handleAuditorRejectChange}>
                      Save &amp; Notify Auditee →
                    </button>
                  </div>
                </div>
                )}"""

if old_auditor_review_block in content:
    content = content.replace(old_auditor_review_block, new_auditor_review_block)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Surgical fixes to PM permissions completed.")
