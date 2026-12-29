"""Predefined system templates (Phase 5) — genuinely written starters.

Served from code with synthetic `sys-…` ids so they can never be modified
or deleted by users. Content is plain text (blank-line separated
paragraphs, `[bracketed]` placeholders to personalise) converted to
TipTap JSON at read time.
"""
from __future__ import annotations

SYSTEM_TEMPLATES: list[dict] = [
    # ---------------------------------------------------- Professional Emails
    {
        "id": "sys-meeting-request",
        "title": "Meeting Request",
        "description": "A polite, agenda-led request to schedule a meeting with a senior or client.",
        "category": "professional_emails",
        "featured": True,
        "content_text": """Subject: Request to meet regarding [Project Name]

Dear [Name],

I hope you are well. I would like to request a brief meeting to discuss [topic, e.g. the proposed project timeline]. Your input would be valuable before we finalise the next steps.

Would [day/time option 1] or [day/time option 2] work for you? The meeting should take no more than 30 minutes, and I am happy to adjust to your schedule.

For reference, the key points I would like to cover are:
1. [Point one]
2. [Point two]
3. [Point three]

Please let me know what suits you, or feel free to suggest an alternative time.

Thank you for your time.

Kind regards,
[Your Name]
[Your Role] | [Company]
[Phone]""",
    },
    {
        "id": "sys-follow-up-email",
        "title": "Follow-up Email",
        "description": "A courteous nudge after a meeting, proposal, or unanswered message — without sounding pushy.",
        "category": "professional_emails",
        "featured": True,
        "content_text": """Subject: Following up on [topic]

Dear [Name],

I hope you are doing well. I wanted to follow up on [our conversation on DATE / the proposal I sent on DATE] regarding [topic].

I completely understand that you have many priorities competing for your attention. I am writing only to check whether you have had a chance to consider [the proposal / next steps], and whether there is any additional information that would help you decide.

If it would be useful, I would be happy to arrange a short call this week to walk through the details together.

Thank you again for your time and consideration.

Warm regards,
[Your Name]
[Your Role] | [Company]
[Phone]""",
    },
    {
        "id": "sys-leave-request",
        "title": "Leave Request",
        "description": "A clear, professional annual-leave request that covers dates and handover.",
        "category": "professional_emails",
        "featured": False,
        "content_text": """Subject: Leave request — [start date] to [end date]

Dear [Manager's Name],

I would like to request annual leave from [start date] to [end date] (a total of [number] working days). I will remain reachable for urgent matters during the first day, should anything come up.

Before I leave, I will make sure the following are handed over:
- [Responsibility or task one] — handed to [colleague]
- [Responsibility or task two] — handed to [colleague]
- [Ongoing project status] — documented in [location]

All urgent deliverables scheduled for that week will be completed in advance.

Please let me know if these dates work for the team, or if there is anything you would like me to prioritise before I go.

Thank you,
[Your Name]
[Team / Department]""",
    },
    {
        "id": "sys-thank-you-email",
        "title": "Thank You Email",
        "description": "A warm, specific thank-you after an interview, meeting, or act of help.",
        "category": "professional_emails",
        "featured": False,
        "content_text": """Subject: Thank you

Dear [Name],

Thank you very much for [your time yesterday / the opportunity to interview / your help with X]. I really enjoyed [specific part of the conversation] and appreciated your insights on [topic].

Our discussion confirmed my enthusiasm for [the role / the project / working together], particularly because of [reason — a team value, a challenge they described, a product direction].

I would welcome the chance to [take the next step / continue the conversation] whenever you think the timing is right. In the meantime, please do not hesitate to contact me if any questions come to mind.

With appreciation,
[Your Name]
[Phone] | [Email]""",
    },
    {
        "id": "sys-professional-apology",
        "title": "Professional Apology",
        "description": "An accountable, no-excuses apology for a mistake or delay, with a clear remedy.",
        "category": "professional_emails",
        "featured": False,
        "content_text": """Subject: Apology regarding [project / delivery / issue]

Dear [Name],

I am writing to apologise sincerely for [what happened — e.g. the delay in delivering the report scheduled for Tuesday]. I understand this has caused [inconvenience / impact on your planning], and I take full responsibility.

To put this right, I have [specific corrective action taken]. The [revised deliverable] will reach you by [new date and time], and I will confirm as soon as it is ready.

I have also [process change — e.g. added a mid-point check] to make sure this does not happen again.

Thank you for your patience, and please let me know if there is anything further you need from me in the meantime.

Sincerely,
[Your Name]
[Your Role] | [Company]""",
    },
    # ---------------------------------------------------- Business Reports
    {
        "id": "sys-project-progress-report",
        "title": "Project Progress Report",
        "description": "A structured status report covering progress, milestones, risks, and next steps.",
        "category": "business_reports",
        "featured": False,
        "content_text": """Project Progress Report — [Project Name]
Reporting period: [start date] to [end date]
Prepared by: [Your Name]
Overall status: [On track / At risk / Delayed]

EXECUTIVE SUMMARY
[Two or three sentences: where the project stands, the headline achievement this period, and anything leadership needs to know.]

PROGRESS AGAINST PLAN
- [Milestone / deliverable] — [completed on DATE / in progress, X% complete]
- [Milestone / deliverable] — [status and evidence]
- [Milestone / deliverable] — [status and evidence]

KEY ACHIEVEMENTS
- [Achievement and its impact]
- [Achievement and its impact]

RISKS AND ISSUES
- [Risk 1] — likelihood [low/medium/high], impact [describe], mitigation: [action and owner]
- [Issue 1] — impact: [describe], action: [what is being done and by when]

NEXT STEPS
1. [Action] — owner [name], due [date]
2. [Action] — owner [name], due [date]
3. [Action] — owner [name], due [date]

DECISIONS REQUIRED
- [Any decision needed from stakeholders, with a deadline]""",
    },
    {
        "id": "sys-weekly-status-report",
        "title": "Weekly Status Report",
        "description": "A concise weekly update your team or manager can skim in two minutes.",
        "category": "business_reports",
        "featured": True,
        "content_text": """Weekly Status Update — [Your Name / Team]
Week of [date]

STATUS: [Green / Amber / Red] — [one-line reason if not green]

COMPLETED THIS WEEK
- [Task or deliverable finished]
- [Task or deliverable finished]

IN PROGRESS
- [Task] — [brief status, expected completion date]
- [Task] — [brief status, expected completion date]

BLOCKERS / HELP NEEDED
- [Blocker, who it affects, and what you need] (or "None this week")

NEXT WEEK'S PRIORITIES
1. [Priority one]
2. [Priority two]
3. [Priority three]""",
    },
    {
        "id": "sys-meeting-summary",
        "title": "Meeting Summary",
        "description": "Circulate decisions and actions after a meeting so everyone leaves aligned.",
        "category": "business_reports",
        "featured": False,
        "content_text": """Meeting Summary — [Meeting Title]
Date: [date] | Attendees: [names]
Purpose: [one-line objective of the meeting]

KEY DISCUSSIONS
- [Topic discussed] — [main points raised and positions taken]
- [Topic discussed] — [main points raised and positions taken]

DECISIONS MADE
1. [Decision] — agreed by [who]
2. [Decision] — agreed by [who]

ACTION ITEMS
- [Action] — owner: [name], due: [date]
- [Action] — owner: [name], due: [date]
- [Action] — owner: [name], due: [date]

NEXT MEETING
[Date/time, or "To be scheduled by [name] by [date]"]""",
    },
    # ---------------------------------------------------- Academic Writing
    {
        "id": "sys-essay-structure",
        "title": "Essay Structure",
        "description": "A classic five-part essay skeleton with guidance on what each section must do.",
        "category": "academic_writing",
        "featured": False,
        "content_text": """ESSAY TITLE: [Your working title or the question being answered]

INTRODUCTION
- Hook: [a relevant opening statement, question, or statistic]
- Context: [brief background the reader needs]
- Thesis: [your clear, arguable central claim in one sentence]

BODY PARAGRAPH 1 — [First main point, stated as a topic sentence]
Evidence: [data, citation, or example supporting the point]
Analysis: [explain how the evidence proves the point — do not just summarise it]
Link: [how this point connects to the thesis]

BODY PARAGRAPH 2 — [Second main point, stated as a topic sentence]
Evidence: [data, citation, or example supporting the point]
Analysis: [explain the significance and address any limitation]
Link: [how this point connects to the thesis]

BODY PARAGRAPH 3 — [Third main point or counter-argument]
Evidence: [data, citation, or example]
Analysis: [evaluate the counter-argument and explain why your thesis still holds]
Link: [how this point connects to the thesis]

CONCLUSION
- Restate the thesis in new words
- Summarise the strongest supporting point from each body paragraph
- Close with the wider implication or a final thought

REFERENCES
[List every source cited, in your institution's required style]""",
    },
    {
        "id": "sys-research-summary",
        "title": "Research Summary",
        "description": "Summarise a paper or study: question, method, findings, and why it matters.",
        "category": "academic_writing",
        "featured": False,
        "content_text": """RESEARCH SUMMARY

Citation: [Authors (year), Title, Journal/Publisher]

RESEARCH QUESTION
[What question did the study set out to answer, and why does it matter?]

METHODOLOGY
- Design: [experiment / survey / case study / literature review]
- Participants or data: [who or what was studied, sample size]
- Measures: [what was recorded and how]

KEY FINDINGS
1. [Main finding, with the supporting figure or quote]
2. [Second finding]
3. [Any unexpected or null result worth noting]

LIMITATIONS
- [Limitation stated by the authors, or one you identified]

WHY IT MATTERS
[The implication for theory, practice, or further research — in your own words.]

MY EVALUATION
[Two or three sentences: how convincing is the evidence, and what would you want to see next?]""",
    },
    # ---------------------------------------------------- Job Applications
    {
        "id": "sys-cover-letter",
        "title": "Cover Letter",
        "description": "A tailored cover letter that connects your proof to the employer's needs.",
        "category": "job_applications",
        "featured": True,
        "content_text": """[Your Name]
[City, Country] | [phone] | [email] | [LinkedIn/portfolio]

[Hiring Manager's Name]
[Company Name]
[Date]

Dear [Hiring Manager's Name / Hiring Team],

I am excited to apply for the [Job Title] position at [Company]. Having followed [Company/product/team]'s work on [specific thing you genuinely admire], I believe my experience in [your two or three strongest relevant skills] aligns closely with what you are looking for.

In my current role at [Current Company], I [quantified achievement — e.g. "reduced report turnaround from five days to one by automating the weekly data pull"]. In a previous project, I [second achievement relevant to this role's core requirement], which taught me [skill this employer needs].

What draws me to [Company] specifically is [a real reason: its mission, a product you use, a team value you share]. I would welcome the opportunity to contribute [the specific value you would bring to THIS team], and I am confident I can make an impact quickly.

Thank you for considering my application. I would be glad to discuss how my background fits your team's goals at your convenience.

Kind regards,
[Your Name]""",
    },
    {
        "id": "sys-internship-application",
        "title": "Internship Application",
        "description": "An internship application email that sounds motivated and specific, not generic.",
        "category": "job_applications",
        "featured": False,
        "content_text": """Subject: Application for [Department] Internship — [Your Name], [University]

Dear [Hiring Manager / Internship Coordinator],

My name is [Your Name], and I am a [year] student of [degree] at [University]. I am writing to apply for the [Department] internship at [Company], advertised on [where you saw it].

I am applying because [specific, honest reason — a product you use, a team whose work you follow, a problem you want to learn to solve]. In my studies I have developed [relevant skills: e.g. "data analysis in Python and Excel, academic writing, and presenting research"], and I strengthened them through [project/course/volunteering with a concrete outcome].

At [Company], I hope to contribute by [an achievable offer — research support, documentation, testing, content] and in return deepen my understanding of [what the internship would teach you]. I am available from [start date] for [duration] and can commit [full-time / N days per week].

I have attached my resume for your review. Thank you for your consideration — I would welcome the opportunity to discuss my application.

Yours sincerely,
[Your Name]
[University] | [phone] | [email]""",
    },
    {
        "id": "sys-resume-summary",
        "title": "Resume Summary",
        "description": "A punchy professional summary paragraph for the top of your resume.",
        "category": "job_applications",
        "featured": False,
        "content_text": """PROFESSIONAL SUMMARY

[Targeted professional title — e.g. "Marketing Executive | Content & Campaigns"]

[Adjective] [professional summary in 3–4 lines: years of experience + core specialism + a signature quantified achievement. Example:]
Results-driven operations coordinator with 3 years of experience streamlining supply records across 40+ vendors. Known for cutting weekly reporting time by 60% through spreadsheet automation and clear, reliable communication with finance and suppliers.

CORE STRENGTHS
- [Skill 1] — [one-word proof, e.g. "reduced errors by 30%"]
- [Skill 2] — [one-word proof]
- [Skill 3] — [one-word proof]

KEY ACHIEVEMENT
[Your single strongest result in one sentence, with numbers.]

Looking to bring [the value you offer] to a [type of team/company] focused on [their goal].""",
    },
    # ---------------------------------------------------- Proposals
    {
        "id": "sys-project-proposal",
        "title": "Project Proposal",
        "description": "A complete project proposal: problem, approach, timeline, budget, and expected outcomes.",
        "category": "proposals",
        "featured": True,
        "content_text": """PROJECT PROPOSAL

Prepared for: [Client / Sponsor]
Prepared by: [Your Name / Team]
Date: [date]

1. PROJECT OVERVIEW
[Two or three sentences: what the project is, for whom, and the outcome it will deliver.]

2. PROBLEM / OPPORTUNITY
[The current pain point or opportunity, with any evidence: cost, time lost, customer impact.]

3. PROPOSED APPROACH
- Phase 1 — [discovery/setup]: [what happens, deliverable]
- Phase 2 — [core work]: [what happens, deliverable]
- Phase 3 — [review and handover]: [what happens, deliverable]

4. TIMELINE
- [Milestone] — [date]
- [Milestone] — [date]
- Final delivery — [date]

5. BUDGET
- [Cost item] — [amount]
- [Cost item] — [amount]
Total: [amount]

6. EXPECTED OUTCOMES
- [Measurable benefit 1]
- [Measurable benefit 2]

7. RISKS AND ASSUMPTIONS
- [Main risk and how it will be managed]
- [Anything assumed about the client's inputs or availability]

NEXT STEP
[The one decision you need, by when — e.g. "Approval to proceed by [date] so we can reserve the team for a [start date] kickoff."]""",
    },
    {
        "id": "sys-business-proposal",
        "title": "Business Proposal",
        "description": "A persuasive business proposal that leads with value, then price, then proof.",
        "category": "proposals",
        "featured": False,
        "content_text": """BUSINESS PROPOSAL

Prepared for: [Prospective Client]
Prepared by: [Your Company / Name]
Date: [date]

THE OPPORTUNITY
[In the client's words where possible: the problem they face and what it costs them today — in time, money, or missed growth.]

OUR SOLUTION
[What you offer, described as outcomes for the client, not features of your product.]
- [Benefit 1 — tied directly to their problem]
- [Benefit 2]
- [Benefit 3]

WHY US
- [Relevant proof: results for similar clients, with numbers]
- [Relevant proof: credentials, testimonials, or track record]
- [What makes your approach different]

INVESTMENT
[Package / option one] — [price]: [what is included]
[Package / option two] — [price]: [what is included]

HOW WE START
1. [First step — e.g. a 30-minute discovery call]
2. [Second step]
3. [Agreement and kickoff]

If this direction looks right, I would be glad to talk it through this week. Simply reply to this proposal or call me at [phone].

[Your Name] | [Role] | [Company]""",
    },
    # ---------------------------------------------------- General Communication
    {
        "id": "sys-announcement",
        "title": "Announcement",
        "description": "A clear all-hands or customer announcement: what changed, why, and what to do.",
        "category": "general_communication",
        "featured": False,
        "content_text": """[Announcement title]

Dear [team / customers / members],

We are pleased to announce [the news in one sentence — e.g. "the launch of our new booking system"].

WHAT IS CHANGING
- [Change one, and when it takes effect]
- [Change two, and when it takes effect]

WHY
[One or two sentences on the reason — the problem it solves or the opportunity it creates. Be honest and specific.]

WHAT YOU NEED TO DO
- [Any action required, with a deadline]
- [Where to go / who to contact with questions]

Thank you for [your continued support / being part of this journey]. We will share more details as they become available, and [your name/team] is happy to answer questions at [contact].

Warm regards,
[Your Name]
[Team / Department]""",
    },
    {
        "id": "sys-formal-request",
        "title": "Formal Request Letter",
        "description": "A formal letter requesting something from an institution or authority.",
        "category": "general_communication",
        "featured": False,
        "content_text": """[Your Full Name]
[Your Address]
[Email] | [Phone]

[Date]

[Recipient's Name / Department]
[Organisation Name]
[Organisation Address]

Dear Sir/Madam / [Name],

Subject: Request for [permission / information / action requested]

I am writing to respectfully request [state your request clearly in one sentence]. I am [briefly say who you are — e.g. "a final-year student at XYZ University, enrolled in the BSc Computer Science programme"].

I am making this request because [your honest reason, with any relevant detail or evidence]. [Optional supporting sentence: who else is affected or what you have already tried.]

I would be grateful if you could [repeat the specific action — e.g. "grant permission for the survey to be conducted on campus between 10 and 15 March"]. I am happy to provide any additional information or documentation that would assist your decision, and to follow any conditions you consider necessary.

Thank you for your time and consideration. I look forward to your reply.

Yours faithfully,
[Your Full Name]
[Signature, if printing]""",
    },
    {
        "id": "sys-welcome-message",
        "title": "Welcome Message",
        "description": "A warm welcome for a new team member, client, or community member.",
        "category": "general_communication",
        "featured": False,
        "content_text": """Welcome to [Team / Company / Community], [Name]!

We are delighted to have you with us. Starting something new takes courage, and we are glad you chose [us / this team].

A few things to help you settle in:
- Your first point of contact is [buddy/manager name] — [how to reach them]
- Our weekly rhythm: [stand-up/meeting details]
- Useful starting resources: [links or where to find them]

Please never hesitate to ask questions — there are no silly ones here, and asking early is always the fastest way to get things done well.

We look forward to everything you will bring to [the team/project/community].

Warm welcome,
[Your Name]
[Role] | [Team / Company]""",
    },
]
