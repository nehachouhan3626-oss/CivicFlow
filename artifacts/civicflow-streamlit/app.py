import streamlit as st
import sqlite3, os, json, random, hashlib
from datetime import datetime
from google import genai
from google.genai import types
import pandas as pd

DB = os.path.join(os.path.dirname(__file__), "civicflow.db")

def init_db():
    with sqlite3.connect(DB) as c:
        c.executescript("""
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT UNIQUE, password TEXT);
CREATE TABLE IF NOT EXISTS complaints (
    id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT, description TEXT,
    category TEXT, severity TEXT, priority_score REAL, department TEXT,
    lat REAL, lon REAL, status TEXT DEFAULT 'Pending',
    duplicates_count INTEGER DEFAULT 0, env_risk_level TEXT,
    env_impact_summary TEXT, immediate_action TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
""")

init_db()

def hash_pw(pw): return hashlib.sha256(pw.encode()).hexdigest()

def get_conn():
    c = sqlite3.connect(DB); c.row_factory = sqlite3.Row; return c

COLS = ["id","user_id","title","description","category","severity","priority_score",
        "department","lat","lon","status","duplicates_count","env_risk_level",
        "env_impact_summary","immediate_action","created_at"]
CATS = ["Roads","Water Infrastructure","Sanitation","Public Safety","Electricity","Parks & Recreation","General"]
SEVS = ["Critical","High","Medium","Low"]
DEPTS = ["Public Works Department","Municipal Water Department","Sanitation Department",
         "Public Safety Department","Electricity Department","Parks Department","General Administration"]

for k,v in [("user_id",None),("username",None),("ai_data",{})]:
    if k not in st.session_state: st.session_state[k] = v

st.set_page_config(page_title="CivicFlow", page_icon="🌊", layout="wide")

with st.sidebar:
    st.title("🌊 CivicFlow")
    st.caption("Public Complaint Prioritization System")
    st.divider()
    if not st.session_state.user_id:
        t1, t2 = st.tabs(["Login", "Sign Up"])
        with t1:
            lu = st.text_input("Username", key="li_u")
            lp = st.text_input("Password", type="password", key="li_p")
            if st.button("Login", use_container_width=True):
                with get_conn() as c:
                    r = c.execute("SELECT id FROM users WHERE username=? AND password=?", (lu, hash_pw(lp))).fetchone()
                if r: st.session_state.user_id = r[0]; st.session_state.username = lu; st.rerun()
                else: st.error("Invalid credentials")
        with t2:
            su = st.text_input("Choose Username", key="su_u")
            sp = st.text_input("Choose Password", type="password", key="su_p")
            if st.button("Create Account", use_container_width=True):
                try:
                    with sqlite3.connect(DB) as c:
                        c.execute("INSERT INTO users (username, password) VALUES (?,?)", (su, hash_pw(sp)))
                    st.success("Account created! Login above.")
                except: st.error("Username already taken.")
    else:
        st.success(f"👤 {st.session_state.username}")
        st.caption(f"User ID: {st.session_state.user_id}")
        if st.button("Logout", use_container_width=True):
            st.session_state.user_id = None; st.session_state.username = None; st.rerun()
    st.divider()
    st.caption("Powered by Gemini 2.5 Flash · SQLite · Streamlit")

tab_submit, tab_dash, tab_admin = st.tabs(["📝 Submit Issue", "📊 Dashboard", "🛠 Admin Panel"])

with tab_submit:
    st.header("Report a Civic Issue")
    st.caption("Use AI to auto-categorize your complaint from text or image.")

    ai = st.session_state.ai_data or {}

    c1, c2 = st.columns([3, 2])
    with c1:
        desc = st.text_area("Describe the issue in detail", value=ai.get("description", ""), height=130,
                            placeholder="e.g. Large pothole on main road causing accidents...")
        loc_txt = st.text_input("Location / Address", value=ai.get("location", ""),
                                placeholder="e.g. MG Road, Block C, near market")
        img = st.file_uploader("Upload photo (optional)", type=["jpg","jpeg","png","webp"])
    with c2:
        st.markdown("**📍 Coordinates**")
        lat = st.number_input("Latitude", value=float(ai.get("lat", 28.6139)), format="%.4f")
        lon = st.number_input("Longitude", value=float(ai.get("lon", 77.2090)), format="%.4f")
        st.map(pd.DataFrame({"latitude":[lat],"longitude":[lon]}), zoom=13)

    if st.button("🤖 Analyze with Gemini AI", type="primary", use_container_width=True):
        if not desc and not img:
            st.warning("Please add a description or upload an image first.")
        else:
            with st.spinner("Gemini 2.5 Flash analyzing your complaint..."):
                prompt = f"""Analyze this civic complaint. Return ONLY valid JSON (no markdown, no code fences) with exactly these fields:
"title" (short 8-word max title),
"description" (concise 2-sentence summary),
"category" (one of: Roads, Water Infrastructure, Sanitation, Public Safety, Electricity, Parks & Recreation, General),
"severity" (one of: Critical, High, Medium, Low),
"department" (one of: Public Works Department, Municipal Water Department, Sanitation Department, Public Safety Department, Electricity Department, Parks Department, General Administration),
"env_risk_level" (one of: Critical, High, Medium, Low, None),
"env_impact_summary" (2 sentences on environmental consequences),
"immediate_action" (1-sentence priority action for officials),
"priority_score" (integer 0-100 based on severity, safety risk, and people affected)

Issue description: {desc or "(image provided)"}
Location: {loc_txt or "unknown"}"""
                try:
                    key = os.environ.get("GEMINI_API_KEY","")
                    client = genai.Client(api_key=key)
                    parts = [types.Part.from_text(text=prompt)]
                    if img:
                        img_bytes = img.read()
                        parts.insert(0, types.Part.from_bytes(data=img_bytes, mime_type=img.type or "image/jpeg"))
                    resp = client.models.generate_content(model="gemini-2.5-flash", contents=parts)
                    raw = resp.text.strip()
                    if raw.startswith("```"): raw = raw.split("```")[1].lstrip("json").strip()
                    data = json.loads(raw)
                    data["lat"] = lat; data["lon"] = lon; data["location"] = loc_txt
                    st.session_state.ai_data = data
                    st.rerun()
                except Exception as e:
                    st.error(f"AI analysis failed: {e}")

    if ai:
        st.success("✅ AI auto-filled the form below — review and submit")
        col_env, col_act = st.columns(2)
        with col_env:
            st.info(f"🌿 **Environmental Impact**\n\n{ai.get('env_impact_summary','—')}")
        with col_act:
            st.warning(f"⚡ **Immediate Action**\n\n{ai.get('immediate_action','—')}")

    st.divider()
    with st.form("complaint_form", clear_on_submit=False):
        st.subheader("Complaint Details")
        title = st.text_input("Title *", value=ai.get("title",""), placeholder="Short descriptive title")
        fc1, fc2 = st.columns(2)
        with fc1:
            cat_idx = CATS.index(ai["category"]) if ai.get("category") in CATS else 6
            category = st.selectbox("Category", CATS, index=cat_idx)
            sev_idx = SEVS.index(ai["severity"]) if ai.get("severity") in SEVS else 2
            severity = st.selectbox("Severity", SEVS, index=sev_idx)
        with fc2:
            dept_idx = DEPTS.index(ai["department"]) if ai.get("department") in DEPTS else 6
            department = st.selectbox("Department", DEPTS, index=dept_idx)
            env_opts = ["None","Low","Medium","High","Critical"]
            env_idx = env_opts.index(ai["env_risk_level"]) if ai.get("env_risk_level") in env_opts else 0
            env_risk = st.selectbox("Environmental Risk Level", env_opts, index=env_idx)
        priority_score = st.slider("Priority Score", 0, 100, int(ai.get("priority_score", 50)))

        submitted = st.form_submit_button("🚀 Submit Complaint", type="primary", use_container_width=True)
        if submitted:
            if not title.strip():
                st.error("Title is required before submitting.")
            else:
                uid = st.session_state.user_id or 0
                with sqlite3.connect(DB) as conn:
                    dup = conn.execute(
                        "SELECT id, priority_score, duplicates_count FROM complaints WHERE category=? AND ABS(lat-?)<=0.0005 AND ABS(lon-?)<=0.0005 AND status!='Resolved'",
                        (category, lat, lon)).fetchone()
                    if dup:
                        new_ps = min(100, dup[1] + 5 + (dup[2] * 2))
                        conn.execute("UPDATE complaints SET duplicates_count=duplicates_count+1, priority_score=? WHERE id=?", (new_ps, dup[0]))
                        st.warning(f"⚠️ Duplicate detected — merged with Complaint #{dup[0]}. Priority boosted to {new_ps:.0f}/100.")
                    else:
                        conn.execute(
                            "INSERT INTO complaints (user_id,title,description,category,severity,priority_score,department,lat,lon,env_risk_level,env_impact_summary,immediate_action) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                            (uid, title.strip(), desc, category, severity, priority_score, department, lat, lon,
                             env_risk, ai.get("env_impact_summary",""), ai.get("immediate_action","")))
                        st.success("✅ Complaint submitted successfully!")
                st.session_state.ai_data = {}
                st.rerun()

with tab_dash:
    st.header("Civic Operations Dashboard")
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM complaints ORDER BY CASE severity WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END, priority_score DESC"
        ).fetchall()
    df = pd.DataFrame([dict(r) for r in rows], columns=COLS) if rows else pd.DataFrame(columns=COLS)

    if df.empty:
        st.info("No complaints yet. Submit the first one!")
    else:
        m1,m2,m3,m4,m5 = st.columns(5)
        m1.metric("Total Complaints", len(df))
        m2.metric("🔴 Critical", len(df[df.severity=="Critical"]))
        m3.metric("⏳ Pending", len(df[df.status=="Pending"]))
        m4.metric("🔧 In Progress", len(df[df.status=="In Progress"]))
        m5.metric("✅ Resolved", len(df[df.status=="Resolved"]))

        dc1, dc2 = st.columns([2,1])
        with dc1:
            st.subheader("📍 Issue Map")
            map_df = df[df.lat.notna() & df.lon.notna()][["lat","lon"]].rename(columns={"lat":"latitude","lon":"longitude"})
            if not map_df.empty: st.map(map_df, zoom=12)
        with dc2:
            st.subheader("📊 By Department")
            dept_counts = df.groupby("department").size().reset_index(name="count").sort_values("count",ascending=False)
            st.bar_chart(dept_counts.set_index("department")["count"])

        st.subheader("🔥 Top Critical Pending Issues")
        top = df[(df.severity=="Critical")&(df.status=="Pending")].nlargest(5,"priority_score")[
            ["id","title","category","department","priority_score","duplicates_count"]]
        if not top.empty: st.dataframe(top, use_container_width=True, hide_index=True)
        else: st.info("No critical pending issues.")

        st.subheader("All Complaints")
        display_cols = ["id","title","category","severity","status","priority_score","department","duplicates_count","env_risk_level","created_at"]
        st.dataframe(df[display_cols].reset_index(drop=True), use_container_width=True, hide_index=True)

with tab_admin:
    st.header("Admin Panel")

    btn1, btn2, btn3 = st.columns([1,1,2])
    with btn1:
        if st.button("🔥 Run Judge Demo", type="primary", use_container_width=True):
            with sqlite3.connect(DB) as conn:
                base_lat, base_lon = 28.6139, 77.2090
                demo_items = [
                    ("Critical pothole causing accidents on MG Road","Roads","Critical",88,"Public Works Department"),
                    ("Sewage overflow in Block C residential area","Sanitation","Critical",92,"Sanitation Department"),
                    ("Broken streetlights on Parliament Street","Electricity","High",74,"Electricity Department"),
                    ("Water supply contamination in Sector 12","Water Infrastructure","Critical",95,"Municipal Water Department"),
                    ("Illegal dumping near Central Park","Parks & Recreation","High",67,"Parks Department"),
                    ("Manhole cover missing on Main Street","Public Safety","Critical",91,"Public Safety Department"),
                    ("Flooded underpass blocking traffic","Roads","High",78,"Public Works Department"),
                    ("Stray dogs menace near school zone","Public Safety","High",72,"Public Safety Department"),
                    ("Broken water main causing road damage","Water Infrastructure","Critical",89,"Municipal Water Department"),
                    ("Overflowing garbage bins in market area","Sanitation","High",65,"Sanitation Department"),
                ]
                for i in range(20):
                    item = demo_items[i % len(demo_items)]
                    dlat = base_lat + random.uniform(-0.0003, 0.0003)
                    dlon = base_lon + random.uniform(-0.0003, 0.0003)
                    conn.execute(
                        "INSERT INTO complaints (user_id,title,description,category,severity,priority_score,department,lat,lon,env_risk_level,env_impact_summary,immediate_action) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                        (0, f"[DEMO] {item[0]}", f"Simulated {item[2].lower()} severity {item[1].lower()} complaint for hackathon demonstration. Affects local residents significantly.",
                         item[1], item[2], item[4], item[3], dlat, dlon,
                         "High" if item[2]=="Critical" else "Medium",
                         f"Unresolved {item[1].lower()} issue poses environmental hazard. Immediate remediation needed.",
                         "Dispatch inspection team within 2 hours."))
                nearby = conn.execute("SELECT category, ROUND(lat,3) as rlat, ROUND(lon,3) as rlon, COUNT(*) as cnt FROM complaints GROUP BY category, ROUND(lat,3), ROUND(lon,3) HAVING cnt>1").fetchall()
                for g in nearby:
                    dups = conn.execute("SELECT id, priority_score, duplicates_count FROM complaints WHERE category=? AND ABS(lat-?)<=0.0005 AND ABS(lon-?)<=0.0005 ORDER BY id ASC", (g[0], g[1], g[2])).fetchall()
                    if len(dups)>1:
                        master = dups[0]
                        new_ps = min(100, master[1] + (len(dups)-1)*3)
                        conn.execute("UPDATE complaints SET duplicates_count=?, priority_score=? WHERE id=?", (len(dups)-1, new_ps, master[0]))
            st.success("✅ 20 demo complaints seeded! Radial duplicate merging applied — check Dashboard.")
            st.rerun()

    with btn2:
        if st.button("🗑 Clear Demo Data", use_container_width=True):
            with sqlite3.connect(DB) as conn:
                conn.execute("DELETE FROM complaints WHERE title LIKE '[DEMO]%'")
            st.success("Demo complaints cleared.")
            st.rerun()

    sort_opt = st.selectbox("Sort Sequence", ["Newest First", "Highest Priority Score First", "Critical First (Triage)"])
    order_map = {
        "Newest First": "created_at DESC",
        "Highest Priority Score First": "priority_score DESC",
        "Critical First (Triage)": "CASE severity WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END, priority_score DESC"
    }
    with get_conn() as conn:
        rows2 = conn.execute(f"SELECT * FROM complaints ORDER BY {order_map[sort_opt]}").fetchall()
    df2 = pd.DataFrame([dict(r) for r in rows2], columns=COLS) if rows2 else pd.DataFrame(columns=COLS)

    if not df2.empty:
        st.subheader("Update Complaint Status")
        uc1, uc2, uc3 = st.columns([2,2,1])
        with uc1:
            sel_id = st.selectbox("Complaint ID", df2["id"].tolist(),
                                  format_func=lambda x: f"#{x} — {df2[df2.id==x]['title'].values[0][:40]}...")
        with uc2:
            new_status = st.selectbox("New Status", ["Pending","In Progress","Resolved","Escalate","Closed"])
        with uc3:
            st.write("")
            st.write("")
            update_btn = st.button("Update", type="primary", use_container_width=True)
        if update_btn and sel_id:
            with sqlite3.connect(DB) as conn:
                conn.execute("UPDATE complaints SET status=? WHERE id=?", (new_status, sel_id))
            row = df2[df2.id==sel_id].iloc[0]
            if new_status in ["Resolved","Escalate"]:
                phone = f"+91-9{random.randint(100000000,999999999)}"
                if new_status == "Resolved":
                    msg = f"Your complaint #{sel_id} ('{row['title'][:30]}') has been RESOLVED by {row['department']}. Thank you for reporting."
                else:
                    msg = f"ALERT: Complaint #{sel_id} ('{row['title'][:30]}') has been ESCALATED to Critical. Emergency response dispatched."
                st.toast(f"📱 SMS → {phone}\n{msg}", icon="📱")
            st.success(f"Complaint #{sel_id} updated to '{new_status}'")
            st.rerun()

        st.subheader(f"Complaints Grid — {sort_opt}")
        grid_cols = ["id","title","severity","status","priority_score","department","duplicates_count","env_risk_level","created_at"]
        st.dataframe(df2[grid_cols].reset_index(drop=True), use_container_width=True, hide_index=True,
                     column_config={
                         "priority_score": st.column_config.ProgressColumn("Priority Score", min_value=0, max_value=100),
                         "duplicates_count": st.column_config.NumberColumn("Duplicates Merged", help="How many duplicate reports were merged into this one"),
                     })

        st.divider()
        st.subheader("📄 Executive Report")
        if st.button("Generate HTML Executive Report", use_container_width=True):
            total, crit = len(df2), len(df2[df2.severity=="Critical"])
            pending, resolved = len(df2[df2.status=="Pending"]), len(df2[df2.status=="Resolved"])
            env_high = len(df2[df2.env_risk_level.isin(["High","Critical"])])
            dept_df = df2.groupby("department").agg(count=("id","count"), avg=("priority_score","mean")).reset_index()
            dept_rows = "".join(f"<tr><td>{r['department']}</td><td style='text-align:center'>{r['count']}</td><td style='text-align:center'>{r['avg']:.1f}</td></tr>" for _,r in dept_df.iterrows())
            top5 = df2.nlargest(5,"priority_score")[["title","severity","priority_score","status","department"]]
            top5_rows = "".join(f"<tr><td>{r['title']}</td><td><span class='badge-{r['severity'].lower()}'>{r['severity']}</span></td><td style='text-align:center'>{r['priority_score']:.0f}</td><td>{r['status']}</td><td>{r['department']}</td></tr>" for _,r in top5.iterrows())
            env_rows = ""
            for _,r in df2[df2.env_risk_level.isin(["High","Critical"])].head(6).iterrows():
                env_rows += f"<div class='alert-box'><strong>[{r['env_risk_level']} RISK]</strong> {r['title']}<br><em>{r['env_impact_summary']}</em></div>"
            html = f"""<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CivicFlow Executive Report — {datetime.now().strftime('%d %b %Y')}</title>
<style>
*{{box-sizing:border-box;margin:0;padding:0}}body{{font-family:'Segoe UI',Arial,sans-serif;color:#1a1a2e;background:#f8f9fa;padding:40px}}
.header{{background:linear-gradient(135deg,#1d3557,#457b9d);color:white;padding:30px;border-radius:12px;margin-bottom:30px}}
.header h1{{font-size:1.8em;margin-bottom:4px}}.header p{{opacity:.8}}
.metrics{{display:grid;grid-template-columns:repeat(5,1fr);gap:15px;margin-bottom:30px}}
.metric{{background:white;border-radius:10px;padding:20px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.08);border-top:4px solid #457b9d}}
.metric .val{{font-size:2.2em;font-weight:700;color:#1d3557}}.metric .lbl{{font-size:.8em;color:#666;margin-top:4px}}
.metric.danger{{border-top-color:#e63946}}.metric.danger .val{{color:#e63946}}
.section{{background:white;border-radius:10px;padding:24px;margin-bottom:20px;box-shadow:0 2px 8px rgba(0,0,0,.08)}}
.section h2{{font-size:1.1em;color:#1d3557;margin-bottom:15px;padding-bottom:8px;border-bottom:2px solid #f1faee}}
table{{width:100%;border-collapse:collapse}}th{{background:#1d3557;color:white;padding:10px 12px;text-align:left;font-size:.85em}}
td{{padding:9px 12px;border-bottom:1px solid #eee;font-size:.88em}}tr:nth-child(even){{background:#f8f9fa}}
.badge-critical{{background:#e63946;color:white;padding:2px 8px;border-radius:4px;font-size:.78em;font-weight:600}}
.badge-high{{background:#f4a261;color:white;padding:2px 8px;border-radius:4px;font-size:.78em;font-weight:600}}
.badge-medium{{background:#e9c46a;color:#333;padding:2px 8px;border-radius:4px;font-size:.78em;font-weight:600}}
.badge-low{{background:#a8dadc;color:#333;padding:2px 8px;border-radius:4px;font-size:.78em;font-weight:600}}
.alert-box{{background:#fff3cd;border-left:4px solid #ffc107;border-radius:4px;padding:12px;margin-bottom:10px;font-size:.88em}}
.alert-box strong{{color:#856404}}.footer{{text-align:center;margin-top:30px;font-size:.8em;color:#999}}
@media print{{body{{padding:20px}}.section{{break-inside:avoid}}}}
</style></head><body>
<div class="header"><h1>🌊 CivicFlow — Executive Summary Report</h1><p>Generated: {datetime.now().strftime('%d %B %Y at %H:%M')} &nbsp;|&nbsp; Reporting Period: Current Active Database</p></div>
<div class="metrics">
<div class="metric"><div class="val">{total}</div><div class="lbl">Total Complaints</div></div>
<div class="metric danger"><div class="val">{crit}</div><div class="lbl">Critical Issues</div></div>
<div class="metric"><div class="val">{pending}</div><div class="lbl">Pending Review</div></div>
<div class="metric"><div class="val">{resolved}</div><div class="lbl">Resolved</div></div>
<div class="metric danger"><div class="val">{env_high}</div><div class="lbl">High Env. Risk</div></div>
</div>
<div class="section"><h2>Department Workload Summary</h2><table><tr><th>Department</th><th>Active Complaints</th><th>Avg Priority Score</th></tr>{dept_rows}</table></div>
<div class="section"><h2>Top 5 Highest Priority Issues — Requiring Immediate Attention</h2><table><tr><th>Issue Title</th><th>Severity</th><th>Score</th><th>Status</th><th>Assigned Department</th></tr>{top5_rows}</table></div>
<div class="section"><h2>⚠ High-Risk Environmental Alerts</h2>{env_rows if env_rows else "<p style='color:#666'>No high environmental risk issues at this time.</p>"}</div>
<div class="footer">This report was generated by CivicFlow — Smart Governance Platform &nbsp;·&nbsp; Confidential &nbsp;·&nbsp; For official use only</div>
</body></html>"""
            st.download_button("⬇️ Download Executive Report (HTML)", html,
                               f"civicflow-executive-report-{datetime.now().strftime('%Y%m%d-%H%M')}.html",
                               "text/html", use_container_width=True)
    else:
        st.info("No complaints in the database yet. Use the Submit tab or run the Judge Demo.")
