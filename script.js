
/* =========================================================
   CYBERSHIELD
   Interactive Cybersecurity Awareness System
   Educational, rule-based and session-only
========================================================= */

"use strict";

/* -------------------- GLOBAL STATE -------------------- */

let scanTotal = 0;
let riskyPatternTotal = 0;
let highRiskTotal = 0;
let moderateRiskTotal = 0;
let lowRiskTotal = 0;
let noWarningTotal = 0;

let quizPoints = 0;
let quizIndex = 0;
let quizCompleted = false;

let blitzScore = 0;
let blitzStreak = 0;
let blitzTimeLeft = 20;
let blitzTimerInterval = null;
let blitzAnswered = false;
let quizAnswered = false;

let incidentIndex = 0;
let incidentPoints = 0;
let incidentAnswered = false;

let privacyCompleted = false;
let analyzerCompleted = false;
let forensicsCompleted = false;
let comparatorCompleted = false;

let passwordAssessmentRecorded = false;

let activityEvents = [];
let exploredSections = new Set();

const achievementState = {
    analyzer: false,
    quiz: false,
    incident: false,
    privacy: false,
    explorer: false
};

/* -------------------- PHISHING DETECTION RULES -------------------- */

const phishingRules = [
    {
        name: "Urgent or threatening language",
        pattern: /\b(urgent|immediately|act now|within 24 hours|account suspended|account blocked|final warning|expire today)\b/i,
        points: 15,
        category: "Pressure tactic",
        description: "The message uses urgency or threatens a negative consequence."
    },
    {
        name: "Sensitive information request",
        pattern: /\b(password|otp|one.time password|pin|cvv|card number|bank details|login credentials)\b/i,
        points: 25,
        category: "Credential request",
        description: "The message refers to confidential authentication or financial information."
    },
    {
        name: "Suspicious reward or prize",
        pattern: /\b(you have won|you won|lottery|prize money|claim your reward|free gift|lucky winner)\b/i,
        points: 15,
        category: "Reward bait",
        description: "An unexpected reward or prize is used to attract attention."
    },
    {
        name: "Unusual payment request",
        pattern: /\b(pay immediately|send money|processing fee|transfer funds|payment required|pay now)\b/i,
        points: 20,
        category: "Payment request",
        description: "The message requests an unusual or urgent payment."
    },
    {
        name: "Impersonation language",
        pattern: /\b(verify your account|confirm your identity|security department|bank support|customer care|official support)\b/i,
        points: 10,
        category: "Possible impersonation",
        description: "The message uses official-sounding language to establish authority."
    },
    {
        name: "Suspicious attachment language",
        pattern: /\b(open the attachment|download this file|enable macros|run this file|install this application)\b/i,
        points: 15,
        category: "Attachment request",
        description: "The message encourages interaction with an unexpected file."
    },
    {
        name: "Unusual secrecy or pressure",
        pattern: /\b(do not tell anyone|keep this confidential|secret transaction|don't discuss this)\b/i,
        points: 15,
        category: "Secrecy tactic",
        description: "The sender discourages independent verification or discussion."
    },
    {
        name: "Unexpected account verification",
        pattern: /\b(account verification|verify immediately|login verification|restore access|reactivate account)\b/i,
        points: 10,
        category: "Account verification",
        description: "The message asks for account verification in an unexpected context."
    }
];

/* -------------------- GENERAL HELPERS -------------------- */

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);
    if (element) element.textContent = value;
}

function makeElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined && text !== null) {
        element.textContent = String(text);
    }

    return element;
}

function clearElement(element) {
    if (element) element.replaceChildren();
}

function addInlineStyles(element, styles) {
    if (!element) return;

    Object.assign(element.style, styles);
}

function getRiskLevel(score) {
    if (score >= 50) return "High Risk";
    if (score >= 25) return "Moderate Risk";
    if (score > 0) return "Low Risk";
    return "No obvious warning patterns";
}

function getRiskClass(risk) {
    if (risk === "High Risk") return "risk-high";
    if (risk === "Moderate Risk") return "risk-moderate";
    if (risk === "Low Risk") return "risk-low";
    return "risk-safe";
}

function getRiskColor(risk) {
    if (risk === "High Risk") return "#ff536b";
    if (risk === "Moderate Risk") return "#ffb547";
    if (risk === "Low Risk") return "#43b9ff";
    return "#37d6a0";
}

function createPanel(title, description, className = "") {
    const panel = makeElement(
        "div",
        `report-panel ${className}`.trim()
    );

    const heading = makeElement("h3", "report-panel-title", title);
    const body = makeElement("p", "report-panel-description", description);

    panel.append(heading, body);

    addInlineStyles(panel, {
        padding: "16px",
        margin: "12px 0",
        borderRadius: "14px",
        border: "1px solid rgba(120,160,220,0.22)",
        background: "rgba(20,35,65,0.48)"
    });

    addInlineStyles(heading, {
        margin: "0 0 8px",
        fontSize: "1rem"
    });

    addInlineStyles(body, {
        margin: "0",
        lineHeight: "1.6",
        opacity: "0.88"
    });

    return panel;
}

function createMetric(label, value, color) {
    const metric = makeElement("div", "report-metric");

    addInlineStyles(metric, {
        padding: "14px",
        borderRadius: "12px",
        background: "rgba(255,255,255,0.045)",
        border: "1px solid rgba(140,170,220,0.16)",
        minWidth: "0"
    });

    const valueElement = makeElement("strong", "report-metric-value", value);
    const labelElement = makeElement("span", "report-metric-label", label);

    addInlineStyles(valueElement, {
        display: "block",
        fontSize: "1.45rem",
        fontWeight: "800",
        color: color || "inherit",
        marginBottom: "5px"
    });

    addInlineStyles(labelElement, {
        display: "block",
        fontSize: "0.78rem",
        opacity: "0.78"
    });

    metric.append(valueElement, labelElement);

    return metric;
}

function createMetricGrid(metrics) {
    const grid = makeElement("div", "report-metrics");

    addInlineStyles(grid, {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))",
        gap: "10px",
        margin: "14px 0"
    });

    metrics.forEach(metric => {
        grid.appendChild(
            createMetric(metric.label, metric.value, metric.color)
        );
    });

    return grid;
}

function createBadge(text, color) {
    const badge = makeElement("span", "report-badge", text);

    addInlineStyles(badge, {
        display: "inline-block",
        padding: "6px 11px",
        borderRadius: "30px",
        fontSize: "0.75rem",
        fontWeight: "800",
        letterSpacing: "0.04em",
        color: color || "#8edfff",
        background: "rgba(100,170,255,0.12)",
        border: `1px solid ${color || "#8edfff"}55`
    });

    return badge;
}

function createProgressBar(value, color) {
    const wrapper = makeElement("div", "report-progress-track");

    addInlineStyles(wrapper, {
        height: "11px",
        width: "100%",
        overflow: "hidden",
        borderRadius: "20px",
        background: "rgba(255,255,255,0.10)",
        margin: "12px 0"
    });

    const bar = makeElement("div", "report-progress-fill");

    addInlineStyles(bar, {
        height: "100%",
        width: `${Math.max(0, Math.min(100, value))}%`,
        borderRadius: "20px",
        background: color || "#36c7ff",
        transition: "width 0.4s ease"
    });

    wrapper.appendChild(bar);

    return wrapper;
}

function createReportHeader(icon, title, subtitle) {
    const header = makeElement("div", "report-header");

    addInlineStyles(header, {
        display: "flex",
        alignItems: "center",
        gap: "13px",
        padding: "15px",
        marginBottom: "12px",
        borderRadius: "14px",
        background: "linear-gradient(120deg, rgba(25,105,180,0.20), rgba(115,70,190,0.14))",
        border: "1px solid rgba(90,170,255,0.22)"
    });

    const iconElement = makeElement("div", "report-icon", icon);

    addInlineStyles(iconElement, {
        fontSize: "1.8rem",
        flexShrink: "0"
    });

    const textContainer = makeElement("div", "report-header-text");
    const heading = makeElement("h2", "", title);
    const description = makeElement("p", "", subtitle);

    addInlineStyles(heading, {
        margin: "0 0 4px",
        fontSize: "1.12rem"
    });

    addInlineStyles(description, {
        margin: "0",
        opacity: "0.76",
        fontSize: "0.84rem"
    });

    textContainer.append(heading, description);
    header.append(iconElement, textContainer);

    return header;
}

function createFindingCard(title, description, number, evidence = "") {
    const card = makeElement("div", "finding-card");

    addInlineStyles(card, {
        display: "flex",
        gap: "12px",
        alignItems: "flex-start",
        padding: "13px",
        margin: "9px 0",
        borderRadius: "12px",
        background: "rgba(255,255,255,0.035)",
        border: "1px solid rgba(130,165,220,0.16)"
    });

    const numberElement = makeElement(
        "span",
        "finding-number",
        number || "!"
    );

    addInlineStyles(numberElement, {
        display: "grid",
        placeItems: "center",
        minWidth: "29px",
        height: "29px",
        borderRadius: "9px",
        color: "#ffcf82",
        background: "rgba(255,175,65,0.13)",
        fontWeight: "800"
    });

    const content = makeElement("div", "finding-content");
    const heading = makeElement("strong", "", title);
    const paragraph = makeElement("p", "", description);

    addInlineStyles(heading, {
        display: "block",
        marginBottom: "4px"
    });

    addInlineStyles(paragraph, {
        margin: "0",
        fontSize: "0.85rem",
        lineHeight: "1.55",
        opacity: "0.78"
    });

    content.append(heading, paragraph);

    if (evidence) {
        const evidenceBox = makeElement("div", "finding-evidence");

        const evidenceLabel = makeElement(
            "strong",
            "",
            "EVIDENCE FOUND"
        );

        const evidenceText = makeElement(
            "code",
            "",
            evidence
        );

        addInlineStyles(evidenceBox, {
            marginTop: "10px",
            padding: "9px 11px",
            borderRadius: "8px",
            background: "rgba(54,199,255,0.08)",
            border: "1px solid rgba(54,199,255,0.22)",
            overflowWrap: "anywhere"
        });

        addInlineStyles(evidenceLabel, {
            display: "block",
            color: "#56caff",
            fontSize: "0.70rem",
            letterSpacing: "0.07em",
            marginBottom: "5px"
        });

        addInlineStyles(evidenceText, {
            display: "block",
            color: "#d6eaff",
            fontSize: "0.82rem",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere"
        });

        evidenceBox.append(evidenceLabel, evidenceText);
        content.appendChild(evidenceBox);
    }

    card.append(numberElement, content);

    return card;
}

function createNotice(title, description, type = "info") {
    const notice = makeElement("div", `report-notice notice-${type}`);

    const colors = {
        info: "#54c9ff",
        warning: "#ffbd59",
        danger: "#ff667a",
        success: "#43d9a2"
    };

    const color = colors[type] || colors.info;

    addInlineStyles(notice, {
        padding: "14px",
        margin: "13px 0",
        borderRadius: "12px",
        border: `1px solid ${color}55`,
        background: `${color}10`
    });

    const heading = makeElement("strong", "", title);
    const paragraph = makeElement("p", "", description);

    addInlineStyles(heading, {
        display: "block",
        color
    });

    addInlineStyles(paragraph, {
        margin: "6px 0 0",
        lineHeight: "1.55",
        fontSize: "0.87rem"
    });

    notice.append(heading, paragraph);

    return notice;
}

function renderMessage(element, heading, lines, className = "") {
    if (!element) return;

    clearElement(element);

    const panel = makeElement(
        "div",
        `structured-output ${className}`.trim()
    );

    panel.appendChild(
        createReportHeader("ℹ️", heading, "CyberShield module report")
    );

    lines.forEach((line, index) => {
        panel.appendChild(
            createFindingCard(
                `Report item ${index + 1}`,
                line,
                String(index + 1).padStart(2, "0")
            )
        );
    });

    element.appendChild(panel);
}

function renderRiskReport(element, data) {
    if (!element) return;

    clearElement(element);

    const {
        title,
        subtitle,
        score,
        risk,
        findings,
        metrics = [],
        recommendation,
        disclaimer
    } = data;

    const report = makeElement("div", "structured-output risk-report");

    report.appendChild(
        createReportHeader("🛡️", title, subtitle)
    );

    const riskPanel = createPanel(
        "OVERALL RISK ASSESSMENT",
        "A rule-based assessment based on the indicators identified in the submitted sample."
    );

    const riskRow = makeElement("div", "risk-summary-row");

    addInlineStyles(riskRow, {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        flexWrap: "wrap"
    });

    const riskLabel = makeElement("strong", "risk-level", risk);
    const scoreLabel = makeElement("strong", "risk-score", `${score}/100`);

    addInlineStyles(riskLabel, {
        color: getRiskColor(risk),
        fontSize: "1.15rem"
    });

    addInlineStyles(scoreLabel, {
        fontSize: "1.4rem"
    });

    riskRow.append(riskLabel, scoreLabel);
    riskPanel.appendChild(riskRow);
    riskPanel.appendChild(createProgressBar(score, getRiskColor(risk)));
    riskPanel.appendChild(createBadge(risk.toUpperCase(), getRiskColor(risk)));

    report.appendChild(riskPanel);

    if (metrics.length) {
        report.appendChild(createMetricGrid(metrics));
    }

    const findingsPanel = createPanel(
        "DETECTED INDICATORS",
        findings.length
            ? `${findings.length} indicator(s) were identified by the current checks.`
            : "No indicators from the current checks were identified."
    );

    if (findings.length) {
        findings.forEach((finding, index) => {
            findingsPanel.appendChild(
                createFindingCard(
                    finding.name,
                    finding.description,
                    String(index + 1).padStart(2, "0")
                )
            );
        });
    } else {
        findingsPanel.appendChild(
            createNotice(
                "No obvious warning patterns detected",
                "This does not prove that the message is genuine. Always verify unexpected messages independently.",
                "success"
            )
        );
    }

    report.appendChild(findingsPanel);

    if (recommendation) {
        report.appendChild(
            createNotice(
                "RECOMMENDED ACTION",
                recommendation,
                risk === "High Risk" ? "danger" : "warning"
            )
        );
    }

    if (disclaimer) {
        report.appendChild(
            createNotice(
                "ASSESSMENT LIMITATION",
                disclaimer,
                "info"
            )
        );
    }

    element.appendChild(report);
}

/* -------------------- MAIN NAVIGATION -------------------- */

function showSection(id) {
    document.querySelectorAll(".module").forEach(section => {
        section.classList.add("hidden");
    });

    const target = getElement(id);

    if (target) {
        target.classList.remove("hidden");
        exploredSections.add(id);
    }

    document.querySelectorAll(".navigation button").forEach(button => {
        button.classList.remove("active");

        if (button.getAttribute("onclick")?.includes(`'${id}'`)) {
            button.classList.add("active");
        }
    });

    updateAchievements();
    updateAnalytics();

    if (target) {
        target.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    document.querySelectorAll(".navigation button").forEach(button => {
        button.classList.remove("active");
    });

    const activeButton = document.querySelector(
        `.navigation button[onclick="showSection('${id}')"]`
    );

    if (activeButton) {
        activeButton.classList.add("active");
    }
}

/* -------------------- INTERNAL SUB-NAVIGATION -------------------- */



function showSubSection(id) {
    const submodules = document.querySelectorAll(".submodule");

    submodules.forEach(module => {
        module.classList.add("hidden");
    });

    const target = getElement(id);

    if (target) {
        target.classList.remove("hidden");

        const parentModule = target.closest(".module");
        if (parentModule) exploredSections.add(parentModule.id);
    }

    // Move Cyber Blitz outside the normal page layout
    if (id === "quiz" && target) {
        if (!target._cyberBlitzPlaceholder) {
            const placeholder = document.createComment(
                "Cyber Blitz original position"
            );

            target.parentNode.insertBefore(placeholder, target);
            target._cyberBlitzPlaceholder = placeholder;
        }

        document.body.appendChild(target);
        document.body.classList.add("cyber-blitz-active");
    }

    document.querySelectorAll(".sub-navigation button").forEach(button => {
        button.classList.remove("active");

        if (button.getAttribute("onclick")?.includes(`'${id}'`)) {
            button.classList.add("active");
        }
    });

    updateAchievements();
}


function exitCyberBlitz() {
    const quiz = getElement("quiz");

    // Restore Cyber Blitz to its original position
    if (quiz && quiz._cyberBlitzPlaceholder) {
        const placeholder = quiz._cyberBlitzPlaceholder;

        if (placeholder.parentNode) {
            placeholder.parentNode.insertBefore(quiz, placeholder);
            placeholder.remove();
        }

        delete quiz._cyberBlitzPlaceholder;
    }

    // Remove full-screen mode
    document.body.classList.remove("cyber-blitz-active");

    // Return to Cyber Academy
    showSubSection("awareness");

    // Bring the academy back into view
    const academy = getElement("academy");

    if (academy) {
        academy.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }
}




/* -------------------- ACTIVITY MONITOR -------------------- */

function recordActivity(type, description, risk = "Normal") {
    activityEvents.unshift({
        type,
        description,
        risk,
        time: new Date().toLocaleTimeString()
    });

    if (activityEvents.length > 30) {
        activityEvents.pop();
    }

    updateActivityPanel();
    updateAnalytics();
}

function updateActivityPanel() {
    const log = getElement("activityLog");

    setText("activityTotal", activityEvents.length);
    setText("activityStatus", "System Active");

    if (!log) return;

    clearElement(log);

    if (activityEvents.length === 0) {
        log.appendChild(
            createNotice(
                "No activity recorded",
                "Use one of the security tools to begin generating session activity.",
                "info"
            )
        );
        return;
    }

    activityEvents.slice(0, 15).forEach(event => {
        const item = makeElement("div", "activity-item");

        const title = makeElement("strong", "", event.type);
        const description = makeElement("p", "", event.description);
        const meta = makeElement(
            "small",
            "",
            `${event.time} • ${event.risk}`
        );

        const color = getRiskColor(
            event.risk === "High Risk" ||
            event.risk === "Moderate Risk" ||
            event.risk === "Low Risk"
                ? event.risk
                : "No obvious warning patterns"
        );

        addInlineStyles(item, {
            padding: "13px",
            margin: "9px 0",
            borderRadius: "11px",
            border: "1px solid rgba(120,160,220,0.18)",
            background: "rgba(255,255,255,0.035)"
        });

        addInlineStyles(title, {
            display: "block",
            marginBottom: "5px"
        });

        addInlineStyles(description, {
            margin: "0 0 7px",
            fontSize: "0.88rem",
            lineHeight: "1.5"
        });

        addInlineStyles(meta, {
            color,
            fontSize: "0.75rem"
        });

        item.append(title, description, meta);
        log.appendChild(item);
    });
}

/* -------------------- PHISHING ANALYZER -------------------- */

function inspectURLs(message) {
    const urls =
        message.match(/(?:https?:\/\/|www\.)[^\s<>"']+/gi) || [];

    const findings = [];

    urls.forEach(rawURL => {
        let url;

        try {
            url = new URL(
                rawURL.startsWith("www.")
                    ? `https://${rawURL}`
                    : rawURL
            );
        } catch {
            findings.push(
                "A link could not be interpreted normally."
            );
            return;
        }

        const host = url.hostname.toLowerCase();

        if (url.protocol === "http:") {
            findings.push(
                "A link uses HTTP instead of encrypted HTTPS."
            );
        }

        if (/bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly/i.test(host)) {
            findings.push(
                "A shortened link hides its final destination."
            );
        }

        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
            findings.push(
                "A link uses a numeric IP address as its host."
            );
        }

        if (host.includes("xn--")) {
            findings.push(
                "A link contains an internationalised domain encoding."
            );
        }

        if (url.username || url.password) {
            findings.push(
                "A link contains unusual credentials before its host."
            );
        }

        if (host.split(".").length >= 5) {
            findings.push(
                "A link uses an unusually long subdomain structure."
            );
        }

        if (url.href.length > 120) {
            findings.push(
                "A link is unusually long and deserves careful inspection."
            );
        }
    });

    return {
        count: urls.length,
        findings
    };
}

function loadSample() {
    const message = getElement("message");
    if (!message) return;

    message.value =
        "URGENT: Your bank account will be suspended today. Verify your password and OTP immediately to restore access. Visit http://secure-bank.example.invalid/verify";

    message.focus();
}

function clearAnalyzer() {
    const message = getElement("message");
    const result = getElement("analysisResult");

    if (message) message.value = "";

    if (result) {
        clearElement(result);
        result.textContent =
            "Enter a message and select Analyse Message.";
    }

    analyzerCompleted = false;
    updateAchievements();
}

function analyzeMessage() {
    const input = getElement("message");
    const result = getElement("analysisResult");

    if (!input || !result) return;

    const message = String(input.value ?? "").trim();

    if (!message) {
        renderMessage(result, "No message entered", [
            "Enter a fictional or non-sensitive sample message before analysing."
        ]);
        return;
    }

    let score = 0;
    const findings = [];

    phishingRules.forEach(rule => {
        if (rule.pattern.test(message)) {
            score += rule.points;

            findings.push({
                name: rule.name,
                description: rule.description
            });
        }
    });

    const urlReport = inspectURLs(message);

    urlReport.findings.forEach(finding => {
        score += 10;

        findings.push({
            name: finding,
            description: "A link characteristic that deserves further inspection was identified."
        });
    });

    score = Math.min(score, 100);

    const risk = getRiskLevel(score);

    scanTotal++;

    if (risk === "High Risk") {
        highRiskTotal++;
    } else if (risk === "Moderate Risk") {
        moderateRiskTotal++;
    } else if (risk === "Low Risk") {
        lowRiskTotal++;
    } else {
        noWarningTotal++;
    }

    riskyPatternTotal += findings.length;

    setText("scanCount", scanTotal);
    setText("threatCount", riskyPatternTotal);

    renderRiskReport(result, {
        title: "Phishing Analysis Report",
        subtitle: "Security Lab / Message Screening",
        score,
        risk,
        findings,
        metrics: [
            {
                label: "Risk score",
                value: `${score}/100`,
                color: getRiskColor(risk)
            },
            {
                label: "Indicators",
                value: findings.length,
                color: "#ffbd59"
            },
            {
                label: "Links detected",
                value: urlReport.count,
                color: "#56caff"
            }
        ],
        recommendation: findings.length
            ? "Do not click unexpected links or provide confidential information. Verify the sender through an independently obtained official contact channel."
            : "Continue to verify the sender, context and destination of any links before taking action.",
        disclaimer: "This is an educational rule-based screening tool. It does not connect to threat-intelligence databases, verify a sender's identity or guarantee that a message is safe."
    });

    analyzerCompleted = true;
    updateAchievements();

    recordActivity(
        "Phishing Analysis",
        `${risk} assessment with ${findings.length} warning indicator(s).`,
        risk
    );
}

/* -------------------- PHISHING FORENSICS -------------------- */

function loadForensicSample() {
    const input = getElement("forensicMessage");
    if (!input) return;

    input.value =
        "Dear Customer, your account has been temporarily restricted. " +
        "Our security department requires immediate verification. " +
        "Please provide your password and OTP today to avoid permanent suspension. " +
        "You have also won a reward. Pay a small processing fee to claim it.";
}

function clearForensics() {
    const input = getElement("forensicMessage");
    const result = getElement("forensicsResult");

    if (input) input.value = "";

    if (result) {
        clearElement(result);
        result.textContent =
            "Enter a message or load the fictional sample to begin.";
    }

    forensicsCompleted = false;
    updateAchievements();
}

function analyzeForensics() {
    const input = getElement("forensicMessage");
    const result = getElement("forensicsResult");

    if (!input || !result) return;

    const message = String(input.value ?? "").trim();

    if (!message) {
        renderMessage(result, "No message entered", [
            "Load the fictional example or enter a sample message."
        ]);
        return;
    }

    const checks = [
        {
            label: "Urgency or pressure",
            pattern: /\b(urgent|immediately|today|within \d+ hours|final warning|act now)\b/i,
            description: "The message attempts to create pressure to act quickly."
        },
        {
            label: "Sensitive information request",
            pattern: /\b(password|otp|pin|cvv|bank details|card number)\b/i,
            description: "The message refers to information that should remain confidential."
        },
        {
            label: "Threat of account restriction",
            pattern: /\b(suspended|blocked|restricted|permanent suspension|lose access)\b/i,
            description: "The message uses a possible account restriction to influence the recipient."
        },
        {
            label: "Reward or prize claim",
            pattern: /\b(won|winner|prize|reward|lottery|claim your gift)\b/i,
            description: "A reward or prize is used as an incentive."
        },
        {
            label: "Payment or processing fee",
            pattern: /\b(processing fee|pay now|send money|transfer funds|payment required)\b/i,
            description: "The message requests payment or a transfer."
        },
        {
            label: "Impersonation or authority claim",
            pattern: /\b(security department|bank support|official team|customer care|administrator)\b/i,
            description: "The sender uses authority-related language."
        }
    ];

    const findings = checks.filter(check =>
        check.pattern.test(message)
    );

    const links = inspectURLs(message);

    links.findings.forEach(finding => {
        findings.push({
            label: "Link characteristic",
            description: finding
        });
    });

    clearElement(result);

    const report = makeElement("div", "structured-output forensics-report");

    report.appendChild(
        createReportHeader(
            "🔬",
            "Message Forensics Report",
            "Security Lab / Indicator Investigation"
        )
    );

    report.appendChild(
        createMetricGrid([
            {
                label: "Indicators identified",
                value: findings.length,
                color: findings.length ? "#ffbd59" : "#43d9a2"
            },
            {
                label: "Links detected",
                value: links.count,
                color: "#56caff"
            },
            {
                label: "Checklist items",
                value: checks.length,
                color: "#a98bff"
            }
        ])
    );

    const evidencePanel = createPanel(
        "EVIDENCE & INDICATORS",
        "The following checklist items matched the submitted message."
    );

    if (findings.length) {
        findings.forEach((finding, index) => {
            evidencePanel.appendChild(
                createFindingCard(
                    finding.label,
                    finding.description,
                    `E${String(index + 1).padStart(2, "0")}`
                )
            );
        });
    } else {
        evidencePanel.appendChild(
            createNotice(
                "No checklist indicators found",
                "The message did not match the current forensic checklist. This is not proof that it is genuine.",
                "success"
            )
        );
    }

    report.appendChild(evidencePanel);

    report.appendChild(
        createNotice(
            "INVESTIGATION RECOMMENDATION",
            "Verify the sender through an independently obtained official contact channel. Do not reply with confidential information or use links from an unexpected message.",
            "warning"
        )
    );

    report.appendChild(
        createNotice(
            "FORENSIC LIMITATION",
            "This checklist identifies patterns in text. It cannot establish who sent the message, inspect a real email server or prove malicious intent.",
            "info"
        )
    );

    result.appendChild(report);

    forensicsCompleted = true;

    recordActivity(
        "Message Forensics",
        `${findings.length} forensic indicator(s) identified.`,
        "Review"
    );

    updateAchievements();
}

/* -------------------- MESSAGE COMPARATOR -------------------- */

function compareMessages() {
    const result = getElement("comparisonResult");
    if (!result) return;

    const examples = [
        {
            title: "Message A — Routine announcement",
            label: "LOW INDICATOR COUNT",
            color: "#43d9a2",
            message:
                "Your library book is due tomorrow. Please return it at the library desk during opening hours.",
            explanation:
                "This example contains ordinary informational language and no obvious request for confidential information.",
            observations: [
                "No request for passwords or OTPs.",
                "No urgency or threat.",
                "No unexpected payment request."
            ]
        },
        {
            title: "Message B — Suspicious account warning",
            label: "MULTIPLE WARNING SIGNS",
            color: "#ff667a",
            message:
                "URGENT! Your account will be blocked. Share your OTP and password immediately to restore access.",
            explanation:
                "This example combines urgency, a threat of account restriction and a request for sensitive information.",
            observations: [
                "Creates urgency.",
                "Threatens account restriction.",
                "Requests confidential authentication information."
            ]
        }
    ];

    clearElement(result);

    const report = makeElement("div", "structured-output comparison-report");

    report.appendChild(
        createReportHeader(
            "⚖️",
            "Message Comparison Report",
            "Security Lab / Side-by-side examination"
        )
    );

    const grid = makeElement("div", "comparison-grid");

    addInlineStyles(grid, {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
        gap: "12px"
    });

    examples.forEach((example, index) => {
        const card = createPanel(
            example.title,
            example.explanation,
            "comparison-card"
        );

        card.appendChild(
            createBadge(example.label, example.color)
        );

        const messageBox = makeElement(
            "blockquote",
            "comparison-message",
            `“${example.message}”`
        );

        addInlineStyles(messageBox, {
            margin: "14px 0",
            padding: "12px",
            borderLeft: `3px solid ${example.color}`,
            background: "rgba(255,255,255,0.04)",
            borderRadius: "6px",
            lineHeight: "1.6"
        });

        card.appendChild(messageBox);

        const observations = makeElement("div", "comparison-observations");

        example.observations.forEach(observation => {
            observations.appendChild(
                createFindingCard(
                    `Observation ${example.observations.indexOf(observation) + 1}`,
                    observation,
                    "•"
                )
            );
        });

        card.appendChild(observations);
        grid.appendChild(card);
    });

    report.appendChild(grid);

    report.appendChild(
        createNotice(
            "KEY COMPARISON LESSON",
            "Examine the sender, context, requests and links. A single warning sign does not prove that a message is fraudulent. Multiple warning signs deserve closer attention.",
            "info"
        )
    );

    result.appendChild(report);

    comparatorCompleted = true;

    recordActivity(
        "Message Comparison",
        "Compared two fictional messages and their warning indicators.",
        "Learning"
    );

    updateAchievements();
}

/* -------------------- PASSWORD STRENGTH LAB -------------------- */

function checkPassword() {
    const input = getElement("passwordInput");
    const fill = getElement("meterFill");
    const result = getElement("passwordResult");
    const advice = getElement("passwordAdvice");

    if (!input || !fill || !result || !advice) return;

    const password = input.value;

    if (!password) {
        fill.style.width = "0%";
        result.textContent = "Enter a fictional test password.";
        advice.textContent =
            "Use this tool locally. Never enter a real password.";

        passwordAssessmentRecorded = false;
        return;
    }

    let score = 0;
    const suggestions = [];

    if (password.length >= 8) score += 20;
    else suggestions.push("Use at least 8 characters.");

    if (password.length >= 12) score += 20;
    else suggestions.push("Consider a longer passphrase.");

    if (/[a-z]/.test(password)) score += 10;
    else suggestions.push("Include lowercase letters.");

    if (/[A-Z]/.test(password)) score += 10;
    else suggestions.push("Include uppercase letters.");

    if (/\d/.test(password)) score += 10;
    else suggestions.push("Include numbers.");

    if (/[^A-Za-z0-9]/.test(password)) score += 15;
    else suggestions.push("Consider including symbols.");

    if (!/(.)\1{2,}/.test(password)) score += 10;
    else suggestions.push("Avoid repeated characters.");

    if (!/password|123456|qwerty|admin|letmein/i.test(password)) {
        score += 5;
    } else {
        suggestions.push("Avoid common password patterns.");
    }

    score = Math.min(score, 100);

    fill.style.width = `${score}%`;

    let label;
    let color;

    if (score < 35) {
        label = "Weak";
        color = "#ff536b";
    } else if (score < 65) {
        label = "Moderate";
        color = "#ffb547";
    } else if (score < 85) {
        label = "Strong";
        color = "#43b9ff";
    } else {
        label = "Very Strong";
        color = "#37d6a0";
    }

    fill.style.background = color;
    result.textContent = `${label} — ${score}/100`;

    advice.textContent = suggestions.length
        ? suggestions.join(" ")
        : "Good variety of character types. Consider using a unique passphrase.";

    // Activity is recorded on blur, not on every keystroke.
    // The entered password is never saved in activity history.
}

function recordPasswordAssessment() {
    const input = getElement("passwordInput");

    if (!input || !input.value || passwordAssessmentRecorded) {
        return;
    }

    passwordAssessmentRecorded = true;

    const result = getElement("passwordResult");
    const assessment = result
        ? result.textContent.split(" — ")[0]
        : "Completed";

    recordActivity(
        "Password Strength Check",
        `A fictional test password was assessed as ${assessment}.`,
        assessment
    );
}

/* -------------------- PRIVACY SIMULATOR -------------------- */

function evaluatePrivacy() {
    const result = getElement("privacyResult");
    if (!result) return;

    const choices = [
        {
            id: "privacyLocation",
            label: "Location access",
            description: "An application may receive location-related information."
        },
        {
            id: "privacyContacts",
            label: "Contacts access",
            description: "An application may access saved contact information."
        },
        {
            id: "privacyPublic",
            label: "Public profile visibility",
            description: "More profile information may be visible to other people."
        },
        {
            id: "privacyUnknown",
            label: "Access granted to an unfamiliar application",
            description: "An unfamiliar application may have permissions that need review."
        }
    ];

    const selected = choices.filter(choice => {
        const element = getElement(choice.id);
        return element && element.checked;
    });

    const exposure = selected.length;

    let level;
    let color;
    let recommendation;

    if (exposure === 0) {
        level = "Low simulated exposure";
        color = "#43d9a2";
        recommendation = "Continue reviewing app permissions periodically and grant only the access that is necessary.";
    } else if (exposure <= 2) {
        level = "Moderate simulated exposure";
        color = "#ffbd59";
        recommendation = "Review the selected permissions and consider whether each one is necessary for the application's function.";
    } else {
        level = "Higher simulated exposure";
        color = "#ff667a";
        recommendation = "Review unnecessary permissions, unfamiliar applications and public profile settings.";
    }

    clearElement(result);

    const report = makeElement("div", "structured-output privacy-report");

    report.appendChild(
        createReportHeader(
            "🔒",
            "Privacy Exposure Assessment",
            "Protection Centre / Privacy Simulator"
        )
    );

    report.appendChild(
        createPanel(
            "SIMULATED EXPOSURE LEVEL",
            "This result is based only on the settings selected in this educational simulation."
        )
    );

    report.appendChild(
        createMetricGrid([
            {
                label: "Selected settings",
                value: `${exposure}/4`,
                color
            },
            {
                label: "Unselected settings",
                value: 4 - exposure,
                color: "#56caff"
            },
            {
                label: "Exposure level",
                value: exposure === 0 ? "Low" : exposure <= 2 ? "Moderate" : "Higher",
                color
            }
        ])
    );

    const panel = createPanel(
        "PERMISSION REVIEW",
        "The following settings were selected for review."
    );

    if (selected.length) {
        selected.forEach((item, index) => {
            panel.appendChild(
                createFindingCard(
                    item.label,
                    item.description,
                    String(index + 1).padStart(2, "0")
                )
            );
        });
    } else {
        panel.appendChild(
            createNotice(
                "No listed settings selected",
                "No exposure settings were selected in this simulation.",
                "success"
            )
        );
    }

    report.appendChild(panel);

    report.appendChild(
        createNotice(
            "PRIVACY RECOMMENDATION",
            recommendation,
            exposure >= 3 ? "danger" : "warning"
        )
    );

    report.appendChild(
        createNotice(
            "SIMULATION LIMITATION",
            "This is an educational simulation, not a scan of your device, applications, permissions or online accounts.",
            "info"
        )
    );

    result.appendChild(report);

    privacyCompleted = true;
    achievementState.privacy = true;

    recordActivity(
        "Privacy Assessment",
        `${level} based on selected simulation settings.`,
        level
    );

    updateAchievements();
}

function resetPrivacy() {
    [
        "privacyLocation",
        "privacyContacts",
        "privacyPublic",
        "privacyUnknown"
    ].forEach(id => {
        const element = getElement(id);
        if (element) element.checked = false;
    });

    const result = getElement("privacyResult");

    if (result) {
        clearElement(result);
        result.textContent =
            "Select the settings to evaluate your simulated privacy exposure.";
    }

    privacyCompleted = false;
    achievementState.privacy = false;

    updateAchievements();
}

/* -------------------- CYBER INCIDENT SIMULATOR -------------------- */

const incidentScenarios = [
    {
        title: "Unexpected Account Alert",
        icon: "📩",
        description:
            "You receive an unexpected message claiming your account will be suspended unless you verify your details through a link.",
        options: [
            {
                text: "Open the link and enter the requested details.",
                correct: false,
                feedback:
                    "Avoid using unexpected links or sharing confidential information."
            },
            {
                text: "Visit the official website independently and check your account.",
                correct: true,
                feedback:
                    "Correct. Independently accessing the official service is safer."
            },
            {
                text: "Forward the message to everyone you know.",
                correct: false,
                feedback:
                    "Do not spread suspicious messages. Report them through an appropriate channel."
            }
        ]
    },
    {
        title: "Unknown Attachment",
        icon: "📎",
        description:
            "An unfamiliar sender emails an unexpected attachment and asks you to open it immediately.",
        options: [
            {
                text: "Open it because the sender says it is urgent.",
                correct: false,
                feedback:
                    "Urgency is not a reason to trust an unexpected attachment."
            },
            {
                text: "Verify the sender and purpose through a separate trusted channel.",
                correct: true,
                feedback:
                    "Correct. Verify unexpected files before interacting with them."
            },
            {
                text: "Download it onto every available device.",
                correct: false,
                feedback:
                    "Avoid downloading unexpected files."
            }
        ]
    },
    {
        title: "Public Wi-Fi Safety",
        icon: "📶",
        description:
            "You are connected to public Wi-Fi and need to access an important online account.",
        options: [
            {
                text: "Use any unfamiliar network that has the strongest signal.",
                correct: false,
                feedback:
                    "An unfamiliar network may not be trustworthy."
            },
            {
                text: "Avoid sensitive transactions on untrusted networks and use a trusted connection.",
                correct: true,
                feedback:
                    "Correct. Use trusted connections for sensitive account activity."
            },
            {
                text: "Share your login details with someone offering Wi-Fi assistance.",
                correct: false,
                feedback:
                    "Never share account credentials with another person."
            }
        ]
    },
    {
        title: "Suspicious QR Code",
        icon: "🔳",
        description:
            "A poster displays a QR code promising a reward. The destination is not clearly identified.",
        options: [
            {
                text: "Scan it and immediately enter personal information.",
                correct: false,
                feedback:
                    "Do not submit information to an unknown destination."
            },
            {
                text: "Check the source and destination carefully before opening anything.",
                correct: true,
                feedback:
                    "Correct. QR codes can lead to unexpected websites."
            },
            {
                text: "Share the QR code with friends as a guaranteed offer.",
                correct: false,
                feedback:
                    "Do not promote an offer that has not been verified."
            }
        ]
    },
    {
        title: "One-Time Password Request",
        icon: "🔐",
        description:
            "Someone claiming to be a support representative asks you to share an OTP to solve an account problem.",
        options: [
            {
                text: "Share the OTP because the person claims to be support staff.",
                correct: false,
                feedback:
                    "Never share an OTP with another person."
            },
            {
                text: "Keep the OTP private and contact the service through official support.",
                correct: true,
                feedback:
                    "Correct. An OTP should remain private."
            },
            {
                text: "Send the OTP in a public group for advice.",
                correct: false,
                feedback:
                    "Never publish or share authentication codes."
            }
        ]
    }
];

function renderIncident() {
    const scenario = incidentScenarios[incidentIndex];
    if (!scenario) return;
    // Restore scenario details when starting or restarting
    ["incidentIcon", "incidentTitle", "incidentDescription"].forEach(id => {
        const element = getElement(id);
        if (element) element.style.display = "";
    });

    setText(
        "incidentProgress",
        `Scenario ${incidentIndex + 1} of ${incidentScenarios.length}`
    );

    setText("incidentIcon", scenario.icon);
    setText("incidentTitle", scenario.title);
    setText("incidentDescription", scenario.description);
    setText("incidentScore", incidentPoints);

    const optionsContainer = getElement("incidentOptions");
    const feedback = getElement("incidentFeedback");
    const nextButton = getElement("incidentNext");

    if (feedback) clearElement(feedback);

    if (nextButton) {
        nextButton.disabled = true;
        nextButton.textContent =
            incidentIndex === incidentScenarios.length - 1
                ? "Finish Challenge"
                : "Next Challenge →";
    }

    incidentAnswered = false;

    if (!optionsContainer) return;

    clearElement(optionsContainer);

    scenario.options.forEach((option, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = option.text;

        button.addEventListener("click", () => {
            chooseIncident(index);
        });

        optionsContainer.appendChild(button);
    });
}

function chooseIncident(index) {
    if (incidentAnswered) return;

    const scenario = incidentScenarios[incidentIndex];
    const option = scenario?.options[index];

    if (!option) return;

    incidentAnswered = true;

    if (option.correct) {
        incidentPoints += 20;
    }

    setText("incidentScore", `Score: ${incidentPoints}`);

    const feedback = getElement("incidentFeedback");

    renderMessage(
        feedback,
        option.correct ? "Correct Decision" : "Safer Approach",
        [option.feedback],
        "incident-feedback"
    );

    if (feedback) {
        feedback.insertBefore(
            createBadge(
                option.correct ? "CORRECT RESPONSE" : "REVIEW REQUIRED",
                option.correct ? "#43d9a2" : "#ffbd59"
            ),
            feedback.firstChild
        );
    }

    const nextButton = getElement("incidentNext");

    if (nextButton) {
        nextButton.disabled = false;
        nextButton.textContent =
            incidentIndex === incidentScenarios.length - 1
                ? "Finish Challenge"
                : "Next Challenge →";
    }

    recordActivity(
        "Cyber Defence Challenge",
        option.correct
            ? `Correct response in ${scenario.title}.`
            : `Reviewed a safer response in ${scenario.title}.`,
        option.correct ? "Success" : "Learning"
    );
}

function nextIncident() {
    if (!incidentAnswered) return;

    if (incidentIndex < incidentScenarios.length - 1) {
        incidentIndex++;
        renderIncident();
        return;
    }

    const options = getElement("incidentOptions");
    const feedback = getElement("incidentFeedback");
    const nextButton = getElement("incidentNext");

    if (options) clearElement(options);
    if (nextButton) nextButton.disabled = true;

    clearElement(feedback);

    // Hide the last scenario when the challenge is completed
    ["incidentIcon", "incidentTitle", "incidentDescription"].forEach(id => {
        const element = getElement(id);
        if (element) element.style.display = "none";
    });

    const report = makeElement("div", "structured-output incident-completion");

    report.appendChild(
        createReportHeader(
            "🏆",
            "Cyber Defence Challenge Completed",
            "Cyber Defence Challenge / Final Report"
        )
    );

    report.appendChild(
        createMetricGrid([
            {
                label: "Final score",
                value: `${incidentPoints}/${incidentScenarios.length * 20}`,
                color: "#43d9a2"
            },
            {
                label: "Scenarios",
                value: incidentScenarios.length,
                color: "#56caff"
            },
            {
                label: "Correct decisions",
                value: `${incidentPoints / 20}/${incidentScenarios.length}`,
                color: "#a98bff"
            }
        ])
    );

    report.appendChild(
        createNotice(
            "LEARNING OBJECTIVE COMPLETED",
            "You have practised responding to common cyber incidents. Remember to verify unexpected requests and protect confidential information.",
            "success"
        )
    );

    if (feedback) feedback.appendChild(report);

    achievementState.incident = true;
    updateAchievements();

    recordActivity(
        "Cyber Defence Challenge Completed",
        `Final score: ${incidentPoints}/${incidentScenarios.length * 20}.`,
        "Completed"
    );

    setText("incidentProgress", "All scenarios completed");
}

function restartIncident() {
    incidentIndex = 0;
    incidentPoints = 0;
    incidentAnswered = false;

    achievementState.incident = false;

    renderIncident();
    updateAchievements();
}

/* -------------------- CYBER QUIZ -------------------- */

const quizQuestions = [
    {
        question:
            "What should you do if an unexpected message asks for your OTP?",
        options: [
            "Share it immediately",
            "Keep it private",
            "Post it online",
            "Send it to a stranger"
        ],
        answer: 1,
        explanation:
            "An OTP is private. Never share it with another person."
    },
    {
        question:
            "Which is the safer way to visit your bank's website?",
        options: [
            "Use a random link in a message",
            "Click an unexpected advertisement",
            "Type the official address yourself",
            "Use a shortened link from an unknown sender"
        ],
        answer: 2,
        explanation:
            "Use an independently verified official website address."
    },
    {
        question: "What does HTTPS mainly indicate?",
        options: [
            "The website is guaranteed to be genuine",
            "The connection uses encryption",
            "The website cannot contain scams",
            "The website is government-owned"
        ],
        answer: 1,
        explanation:
            "HTTPS encrypts the connection, but it does not guarantee that a website is trustworthy."
    },
    {
        question: "What is phishing?",
        options: [
            "A method of backing up files",
            "A type of computer display",
            "An attempt to trick people into revealing information",
            "A normal software update"
        ],
        answer: 2,
        explanation:
            "Phishing uses deceptive messages or websites to obtain sensitive information."
    },
    {
        question:
            "What should you do with an unexpected attachment from an unknown sender?",
        options: [
            "Open it immediately",
            "Forward it to everyone",
            "Verify the sender before interacting with it",
            "Disable all security settings"
        ],
        answer: 2,
        explanation:
            "Verify unexpected attachments before opening or downloading them."
    }
];


/* =========================================================
   CYBER BLITZ — ARCADE GAME ENGINE
========================================================= */

function stopBlitzTimer() {
    if (blitzTimerInterval !== null) {
        clearInterval(blitzTimerInterval);
        blitzTimerInterval = null;
    }
}

function updateBlitzDashboard() {
    setText("blitzScore", blitzScore);
    setText("blitzStreak", blitzStreak);
    setText(
        "blitzRound",
        `${Math.min(quizIndex + 1, quizQuestions.length)} / ${quizQuestions.length}`
    );

    const completed = quizCompleted
        ? 100
        : Math.round((quizIndex / quizQuestions.length) * 100);

    setText("blitzProgressText", `${completed}% COMPLETE`);

    const progressFill = getElement("blitzProgressFill");

    if (progressFill) {
        progressFill.style.width = `${completed}%`;
    }
}

function startBlitzTimer() {
    stopBlitzTimer();

    blitzTimeLeft = 20;
    setText("blitzTimer", `${blitzTimeLeft}s`);

    blitzTimerInterval = setInterval(() => {
        if (blitzAnswered || quizCompleted) {
            stopBlitzTimer();
            return;
        }

        blitzTimeLeft--;

        setText("blitzTimer", `${blitzTimeLeft}s`);

        if (blitzTimeLeft <= 0) {
            stopBlitzTimer();
            handleBlitzTimeout();
        }
    }, 1000);
}

function handleBlitzTimeout() {
    if (blitzAnswered || quizCompleted) return;

    blitzAnswered = true;
    blitzStreak = 0;

    const current = quizQuestions[quizIndex];
    const optionsContainer = getElement("options");
    const nextButton = getElement("nextButton");

    if (optionsContainer) {
        const buttons = optionsContainer.querySelectorAll("button");

        buttons.forEach((button, index) => {
            button.disabled = true;

            if (index === current.answer) {
                button.classList.add("correct-answer");
            }
        });
    }

    setText(
        "feedback",
        `⏰ TIME UP! Correct answer: ${current.options[current.answer]}. ${current.explanation}`
    );

    setText("blitzStreak", blitzStreak);

    if (nextButton) {
        nextButton.disabled = false;
        nextButton.textContent = "NEXT CHALLENGE →";
    }
}

function renderQuestion() {
    const current = quizQuestions[quizIndex];

    if (!current || quizCompleted) return;

    blitzAnswered = false;

    setText(
        "questionNumber",
        `ROUND ${quizIndex + 1} OF ${quizQuestions.length}`
    );

    setText("question", current.question);
    setText("feedback", "");

    const optionsContainer = getElement("options");
    const nextButton = getElement("nextButton");

    if (nextButton) {
        nextButton.disabled = true;
        nextButton.textContent = "NEXT CHALLENGE →";
    }

    if (!optionsContainer) return;

    optionsContainer.innerHTML = "";

    current.options.forEach((option, index) => {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = option;

        button.addEventListener("click", () => {
            selectBlitzAnswer(index);
        });

        optionsContainer.appendChild(button);
    });

    updateBlitzDashboard();
    startBlitzTimer();
}

function selectBlitzAnswer(index) {
    if (blitzAnswered || quizCompleted) return;

    const current = quizQuestions[quizIndex];

    if (!current || !current.options[index]) return;

    blitzAnswered = true;
    stopBlitzTimer();

    const optionsContainer = getElement("options");
    const nextButton = getElement("nextButton");

    if (optionsContainer) {
        optionsContainer.querySelectorAll("button").forEach(button => {
            button.disabled = true;
        });
    }

    const correct = index === current.answer;

    if (correct) {
        quizPoints++;
        blitzStreak++;

        const streakBonus = Math.min(blitzStreak * 10, 50);
        const timeBonus = blitzTimeLeft * 2;

        blitzScore += 100 + streakBonus + timeBonus;

        setText(
            "feedback",
            `⚡ CORRECT! +${100 + streakBonus + timeBonus} POINTS! ${current.explanation}`
        );

        if (optionsContainer) {
            optionsContainer.children[index]?.classList.add("correct-answer");
        }

    } else {
        blitzStreak = 0;

        setText(
            "feedback",
            `NOT QUITE! Correct answer: ${current.options[current.answer]}. ${current.explanation}`
        );

        if (optionsContainer) {
            optionsContainer.children[current.answer]?.classList.add("correct-answer");
            optionsContainer.children[index]?.classList.add("wrong-answer");
        }
    }

    setText("quizScore", Math.round((quizPoints / quizQuestions.length) * 100) + "%");

    updateBlitzDashboard();

    if (nextButton) {
        nextButton.disabled = false;
        nextButton.textContent =
            quizIndex === quizQuestions.length - 1
                ? "FINISH GAME →"
                : "NEXT CHALLENGE →";
    }

    recordActivity(
        "Cyber Blitz",
        correct
            ? `Correct answer in round ${quizIndex + 1}.`
            : `Reviewed the correct answer in round ${quizIndex + 1}.`,
        correct ? "Success" : "Learning"
    );
}

function nextQuestion() {
    if (!blitzAnswered || quizCompleted) return;

    if (quizIndex < quizQuestions.length - 1) {
        quizIndex++;
        renderQuestion();
        return;
    }

    finishQuiz();
}

function finishQuiz() {
    if (quizCompleted) return;

    stopBlitzTimer();

    quizCompleted = true;

    const optionsContainer = getElement("options");
    const nextButton = getElement("nextButton");

    if (optionsContainer) optionsContainer.innerHTML = "";

    if (nextButton) {
        nextButton.disabled = true;
        nextButton.textContent = "GAME COMPLETED";
    }

    const percentage = Math.round(
        (quizPoints / quizQuestions.length) * 100
    );

    setText(
        "questionNumber",
        "🏆 CYBER BLITZ — MISSION COMPLETED"
    );

    setText(
        "question",
        `FINAL SCORE: ${blitzScore} POINTS`
    );

    setText(
        "feedback",
        `You answered ${quizPoints} out of ${quizQuestions.length} questions correctly. Accuracy: ${percentage}%. Great effort!`
    );

    setText("quizScore", `${percentage}%`);

    updateBlitzDashboard();

    achievementState.quiz = true;
    updateAchievements();

    recordActivity(
        "Cyber Blitz Completed",
        `Score: ${blitzScore} points. Accuracy: ${percentage}%.`,
        "Completed"
    );
}

function restartQuiz() {
    stopBlitzTimer();

    quizPoints = 0;
    quizIndex = 0;
    quizCompleted = false;

    blitzScore = 0;
    blitzStreak = 0;
    blitzTimeLeft = 20;
    blitzAnswered = false;

    achievementState.quiz = false;

    setText("quizScore", "0%");

    renderQuestion();
    updateAchievements();
}

// Initialise Cyber Blitz
renderQuestion();


/* -------------------- ANALYTICS -------------------- */

function updateAnalytics() {
    setText("analyticsScans", scanTotal);
    setText("analyticsHigh", highRiskTotal);
    setText("analyticsModerate", moderateRiskTotal);
    setText("analyticsLow", lowRiskTotal);

    updateRiskChart();
    updateActivityChart();
}

function updateRiskChart() {
    const chart = getElement("riskChart");
    if (!chart) return;

    const values = [
        { label: "High Risk", value: highRiskTotal, color: "#ff536b" },
        { label: "Moderate Risk", value: moderateRiskTotal, color: "#ffb547" },
        { label: "Low Risk", value: lowRiskTotal, color: "#43b9ff" },
        { label: "No Warning Patterns", value: noWarningTotal, color: "#37d6a0" }
    ];

    const maxValue = Math.max(
        1,
        ...values.map(item => item.value)
    );

    clearElement(chart);

    values.forEach(item => {
        const row = makeElement("div", "chart-row");
        const label = makeElement(
            "span",
            "chart-label",
            `${item.label}: ${item.value}`
        );

        const track = makeElement("div", "chart-track");
        const bar = makeElement("div", "chart-bar");

        bar.style.width =
            `${(item.value / maxValue) * 100}%`;

        bar.style.background = item.color;

        track.appendChild(bar);
        row.append(label, track);
        chart.appendChild(row);
    });
}

function updateActivityChart() {
    const chart = getElement("activityChart");
    if (!chart) return;

    const counts = {};

    activityEvents.forEach(event => {
        counts[event.type] = (counts[event.type] || 0) + 1;
    });

    const entries = Object.entries(counts).slice(0, 8);

    const maxValue = Math.max(
        1,
        ...entries.map(entry => entry[1])
    );

    clearElement(chart);

    if (entries.length === 0) {
        chart.appendChild(
            createNotice(
                "Awaiting activity",
                "Activity will appear here after you use the tools.",
                "info"
            )
        );
        return;
    }

    entries.forEach(([name, count]) => {
        const row = makeElement("div", "chart-row");
        const label = makeElement(
            "span",
            "chart-label",
            `${name}: ${count}`
        );

        const track = makeElement("div", "chart-track");
        const bar = makeElement("div", "chart-bar");

        bar.style.width =
            `${(count / maxValue) * 100}%`;

        track.appendChild(bar);
        row.append(label, track);
        chart.appendChild(row);
    });
}

/* -------------------- ACHIEVEMENTS -------------------- */

function updateAchievements() {
    achievementState.analyzer =
        analyzerCompleted ||
        forensicsCompleted ||
        comparatorCompleted;

    achievementState.explorer =
        exploredSections.size >= 5;

    const achievementIDs = {
        analyzer: "badgeAnalyzer",
        quiz: "badgeQuiz",
        incident: "badgeIncident",
        privacy: "badgePrivacy",
        explorer: "badgeExplorer"
    };

    let unlocked = 0;

    Object.entries(achievementIDs).forEach(([key, id]) => {
        const badge = getElement(id);
        const isUnlocked = Boolean(achievementState[key]);

        if (isUnlocked) unlocked++;

        if (badge) {
            badge.classList.toggle("unlocked", isUnlocked);
            badge.classList.toggle("locked", !isUnlocked);

            const status = badge.querySelector("small");

            if (status) {
                status.textContent =
                    isUnlocked ? "UNLOCKED" : "LOCKED";
            }
        }
    });

    const points =
        (achievementState.analyzer ? 20 : 0) +
        (achievementState.quiz ? 20 : 0) +
        (achievementState.incident ? 30 : 0) +
        (achievementState.privacy ? 15 : 0) +
        (achievementState.explorer ? 15 : 0);

    setText("achievementPoints", points);
    setText("badgeCount", `${unlocked}/5`);
}

/* -------------------- CERTIFICATE -------------------- */

function generateCertificate() {
    const nameInput = getElement("certificateName");
    const output = getElement("certificateArea");

    const name = String(nameInput?.value ?? "").trim();

    if (!name) {
        if (output) {
            output.textContent =
                "Please enter a display name first.";
        }
        return;
    }

    if (!output) return;

    clearElement(output);

    const certificate = document.createElement("div");
    certificate.className = "certificate-print";

    const heading = makeElement(
        "h2",
        "",
        "CERTIFICATE OF PARTICIPATION"
    );

    const intro = makeElement(
        "p",
        "",
        "This certificate is presented to"
    );

    const recipient = makeElement("h3", "", name);

    const subject = makeElement(
        "p",
        "",
        "For participating in the CyberShield cybersecurity awareness project."
    );

    const footer = makeElement(
        "p",
        "",
        "CYBERSHIELD | COMPUTER SCIENCE EXHIBITION PROJECT"
    );

    certificate.append(
        heading,
        intro,
        recipient,
        subject,
        footer
    );

    output.appendChild(certificate);

    const printButton = makeElement(
        "button",
        "no-print",
        "Print Certificate"
    );

    printButton.type = "button";

    printButton.addEventListener("click", () => {
        window.print();
    });

    output.appendChild(printButton);

    recordActivity(
        "Certificate Prepared",
        "An educational participation certificate was generated.",
        "Completed"
    );
}

/* -------------------- DEMONSTRATION MODE -------------------- */

function startInteractiveDemo() {
    showSection("security");
    showSubSection("analyzer");

    const content = getElement("demoContent");

    if (content) {
        clearElement(content);

        content.appendChild(
            createNotice(
                "INTERACTIVE DEMO STARTED",
                "Load the fictional phishing sample, analyse it, review the warning indicators, then explore the Forensics and Comparator tools.",
                "success"
            )
        );
    }

    recordActivity(
        "Interactive Demo",
        "Started the guided hands-on security demonstration.",
        "Learning"
    );
}

function startGuidedDemo() {
    const content = getElement("demoContent");
    if (!content) return;

    const steps = [
        {
            title: "Step 1 — Security Lab",
            description:
                "Introduce the phishing analyzer and explain how warning indicators are identified."
        },
        {
            title: "Step 2 — Message Forensics",
            description:
                "Show how urgency, impersonation and requests for confidential information can be reviewed."
        },
        {
            title: "Step 3 — Protection Centre",
            description:
                "Demonstrate password-strength guidance and privacy-setting awareness."
        },
        {
            title: "Step 4 — Incident Simulator",
            description:
                "Show how users can practise choosing safer responses to common cyber incidents."
        },
        {
            title: "Step 5 — Cyber Academy",
            description:
                "Introduce the quiz and awareness topics."
        },
        {
            title: "Step 6 — Command Centre",
            description:
                "Explain session activity records, analytics and educational alerts."
        },
        {
            title: "Step 7 — Achievements",
            description:
                "Show the learning badges and participation certificate."
        }
    ];

    let currentStep = 0;

    function displayStep() {
        clearElement(content);

        const report = makeElement("div", "structured-output demo-step");

        report.appendChild(
            createReportHeader(
                "🎤",
                steps[currentStep].title,
                "CyberShield exhibition presentation"
            )
        );

        report.appendChild(
            createPanel(
                "PRESENTATION NOTES",
                steps[currentStep].description
            )
        );

        report.appendChild(
            createProgressBar(
                ((currentStep + 1) / steps.length) * 100,
                "#43b9ff"
            )
        );

        const progress = makeElement(
            "p",
            "demo-progress",
            `Presentation step ${currentStep + 1} of ${steps.length}`
        );

        const next = makeElement(
            "button",
            "demo-next-button",
            currentStep === steps.length - 1
                ? "Finish Presentation"
                : "Next Step"
        );

        next.type = "button";

        next.addEventListener("click", () => {
            if (currentStep < steps.length - 1) {
                currentStep++;
                displayStep();
            } else {
                clearElement(content);

                content.appendChild(
                    createNotice(
                        "PRESENTATION COMPLETED",
                        "Guided presentation completed. You can now demonstrate any module independently.",
                        "success"
                    )
                );
            }
        });

        report.append(progress, next);
        content.appendChild(report);
    }

    displayStep();
    content.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
    recordActivity(
        "Guided Presentation",
        "Started the CyberShield presentation walkthrough.",
        "Learning"
    );
}

/* -------------------- INITIALISATION -------------------- */

function initialiseCyberShield() {
    setText("moduleCount", "06");
    setText("scanCount", "0");
    setText("quizScore", "0");
    setText("threatCount", "0");

    setText("systemStatus", "SYSTEM ONLINE");

    document.querySelectorAll(".module").forEach(section => {
        section.classList.add("hidden");
    });

    const firstSection = getElement("security");

    if (firstSection) {
        firstSection.classList.remove("hidden");
        exploredSections.add("security");
    }

    document.querySelectorAll(".submodule").forEach(module => {
        module.classList.add("hidden");
    });

    const firstSubmodule = getElement("analyzer");

    if (firstSubmodule) {
        firstSubmodule.classList.remove("hidden");
    }

    document.querySelectorAll(".navigation button").forEach(button => {
        button.classList.remove("active");
    });

    document.querySelectorAll(".sub-navigation button").forEach(button => {
        button.classList.remove("active");
    });

    const firstSubButton = document.querySelector(
        '.sub-navigation button[onclick*="analyzer"]'
    );

    if (firstSubButton) {
        firstSubButton.classList.add("active");
    }

    const firstMainButton = document.querySelector(
        '.navigation button[onclick*="security"]'
    );

    if (firstMainButton) {
        firstMainButton.classList.add("active");
    }

    const passwordInput = getElement("passwordInput");

    if (passwordInput) {
        passwordInput.addEventListener("input", () => {
            passwordAssessmentRecorded = false;
        });

        passwordInput.addEventListener("blur", () => {
            recordPasswordAssessment();
        });
    }

    renderQuestion();
    renderIncident();

    updateActivityPanel();
    updateAnalytics();
    updateAchievements();

    recordActivity(
        "System Initialised",
        "CyberShield educational modules are ready.",
        "Normal"
    );
}

document.addEventListener(
    "DOMContentLoaded",
    initialiseCyberShield
);

/* =========================================================
   CYBERSHIELD — ADVANCED PHISHING ANALYZER UPGRADE
   Add this block at the VERY END of script.js.
   Preserves the existing modules and navigation.
========================================================= */

const advancedPhishingRules = [
    {
        name: "Urgency or artificial deadline",
        pattern: /\b(urgent|immediately|act now|within \d+\s*(hours?|minutes?)|expires? today|final warning|last chance)\b/i,
        points: 12,
        category: "Psychological pressure",
        description: "The message creates time pressure that may discourage careful verification."
    },
    {
        name: "Threat of account restriction",
        pattern: /\b(account (?:will be|has been) (?:suspended|blocked|locked)|permanent suspension|lose access|account termination)\b/i,
        points: 18,
        category: "Threat",
        description: "The message uses a possible account restriction to influence your decision."
    },
    {
        name: "Request for authentication secrets",
        pattern: /\b(share|send|provide|enter|confirm|submit|verify)\b.{0,55}\b(password|otp|one.time password|pin|cvv|login credentials)\b|\b(password|otp|one.time password|pin|cvv|login credentials)\b.{0,55}\b(share|send|provide|enter|confirm|submit)\b/i,
        points: 25,
        category: "Credential harvesting",
        description: "The message appears to request confidential authentication information."
    },
    {
        name: "Financial information request",
        pattern: /\b(share|send|provide|enter|submit|confirm)\b.{0,55}\b(card number|bank details|account number|debit card|credit card)\b|\b(card number|bank details|account number|debit card|credit card)\b.{0,55}\b(share|send|provide|enter|submit)\b/i,
        points: 20,
        category: "Financial information",
        description: "The message appears to request sensitive financial information."
    },
    {
        name: "Unexpected reward or prize",
        pattern: /\b(you have won|you won|lucky winner|claim your reward|claim your prize|free gift|lottery winner|prize money)\b/i,
        points: 14,
        category: "Reward bait",
        description: "An unexpected reward or prize may be used to attract attention."
    },
    {
        name: "Unusual payment demand",
        pattern: /\b(pay immediately|send money|processing fee|transfer funds|payment required|pay now|claim fee)\b/i,
        points: 16,
        category: "Payment pressure",
        description: "The message requests payment or a transfer, potentially under pressure."
    },
    {
        name: "Authority or impersonation language",
        pattern: /\b(security department|bank support|official support|customer care|account department|technical support team)\b/i,
        points: 7,
        category: "Possible impersonation",
        description: "Official-sounding language is used. This is a contextual warning, not proof of impersonation."
    },
    {
        name: "Unexpected attachment instruction",
        pattern: /\b(open the attachment|download this file|enable macros|run this file|install this application|open attached file)\b/i,
        points: 14,
        category: "Attachment risk",
        description: "The message encourages interaction with an unexpected file."
    },
    {
        name: "Secrecy or isolation tactic",
        pattern: /\b(do not tell anyone|keep this confidential|secret transaction|don't discuss this|do not discuss this)\b/i,
        points: 13,
        category: "Secrecy tactic",
        description: "The sender discourages independent discussion or verification."
    },
    {
        name: "Unexpected verification request",
        pattern: /\b(verify your account|confirm your identity|restore access|reactivate account|account verification required)\b/i,
        points: 9,
        category: "Verification request",
        description: "The message asks for account verification. Check whether the request was expected."
    },
    {
        name: "Suspicious contact or reply instruction",
        pattern: /\b(reply with your|send your details to|contact this number immediately|message this number to claim)\b/i,
        points: 12,
        category: "Unusual contact instruction",
        description: "The message directs you to an unusual contact or reply channel."
    }
];

function advancedInspectURLs(message) {
    const expression = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
    const matches = message.match(expression) || [];
    const findings = [];
    const inspected = [];

    const suspiciousShorteners = [
        "bit.ly",
        "tinyurl.com",
        "t.co",
        "goo.gl",
        "is.gd",
        "cutt.ly",
        "rebrand.ly",
        "shorturl.at"
    ];

    matches.forEach((raw, index) => {
        const cleaned = raw.replace(/[),.;!?]+$/g, "");
        let parsed;

        try {
            parsed = new URL(
                cleaned.startsWith("www.")
                    ? `https://${cleaned}`
                    : cleaned
            );
        } catch {
            findings.push({
                name: "Unrecognised link format",
                description: "A link could not be interpreted normally. Its destination should be checked carefully.",
                points: 8,
                category: "URL structure"
            });
            return;
        }

        const host = parsed.hostname.toLowerCase();
        const domainParts = host.split(".");
        const fullURL = parsed.href;

        inspected.push({
            number: index + 1,
            host,
            protocol: parsed.protocol,
            length: fullURL.length,
            url: cleaned
        });

        if (parsed.protocol === "http:") {
            findings.push({
                name: "Unencrypted HTTP link",
                description: `Link ${index + 1} uses HTTP rather than HTTPS. This does not prove fraud, but the connection does not provide HTTPS encryption.`,
                points: 9,
                category: "Connection security"
            });
        }

        if (suspiciousShorteners.some(shortener =>
            host === shortener || host.endsWith(`.${shortener}`)
        )) {
            findings.push({
                name: "URL shortener detected",
                description: `Link ${index + 1} uses a shortened-link service (${host}). The final destination is not apparent from the displayed address.`,
                points: 12,
                category: "Hidden destination"
            });
        }

        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
            findings.push({
                name: "Numeric IP address used as host",
                description: `Link ${index + 1} uses a numeric IP address instead of a conventional domain name.`,
                points: 16,
                category: "Unusual destination"
            });
        }

        if (host.includes("xn--")) {
            findings.push({
                name: "Internationalised domain encoding",
                description: `Link ${index + 1} contains an encoded internationalised domain. Check the displayed domain carefully for lookalike characters.`,
                points: 12,
                category: "Domain appearance"
            });
        }

        if (parsed.username || parsed.password) {
            findings.push({
                name: "Unusual URL credentials",
                description: `Link ${index + 1} contains user-information fields before the host. This is an unusual URL structure.`,
                points: 18,
                category: "URL structure"
            });
        }

        if (domainParts.length >= 5) {
            findings.push({
                name: "Deep subdomain structure",
                description: `Link ${index + 1} contains several domain levels (${host}). Inspect the actual registered domain rather than relying on the first words.`,
                points: 9,
                category: "Domain structure"
            });
        }

        if (fullURL.length > 120) {
            findings.push({
                name: "Unusually long URL",
                description: `Link ${index + 1} is unusually long. Long addresses can make the destination harder to inspect.`,
                points: 6,
                category: "URL appearance"
            });
        }

        if (parsed.port && !["80", "443"].includes(parsed.port)) {
            findings.push({
                name: "Non-standard URL port",
                description: `Link ${index + 1} uses a non-standard port (${parsed.port}). This deserves additional inspection.`,
                points: 8,
                category: "URL structure"
            });
        }
    });

    return {
        count: matches.length,
        inspected,
        findings
    };
}

function advancedGetRecommendations(findings, risk) {
    const categories = new Set(findings.map(item => item.category));
    const advice = [];

    if (categories.has("Credential harvesting") ||
        categories.has("Financial information")) {
        advice.push("Do not provide passwords, OTPs, PINs, CVVs or banking details in response to this message.");
    }

    if (categories.has("Hidden destination") ||
        categories.has("Unusual destination") ||
        categories.has("Domain structure") ||
        categories.has("Domain appearance") ||
        categories.has("URL structure")) {
        advice.push("Do not open the suspicious link. If necessary, independently locate the official website instead.");
    }

    if (categories.has("Psychological pressure") ||
        categories.has("Threat") ||
        categories.has("Payment pressure")) {
        advice.push("Do not let deadlines or threats rush your decision. Verify the request independently.");
    }

    if (categories.has("Attachment risk")) {
        advice.push("Do not open unexpected attachments or install files before verifying their source.");
    }

    if (categories.has("Possible impersonation")) {
        advice.push("Contact the organisation through contact information obtained independently, not from the message.");
    }

    if (risk === "No obvious warning patterns" || risk === "Low Risk") {
        advice.push("A low score does not establish authenticity. Check the sender, context and destination before acting.");
    }

    if (!advice.length) {
        advice.push("Review the sender, purpose and context. Independently verify unexpected requests before responding.");
    }

    return advice;
}

function advancedAnalyzeMessage() {
    const input = getElement("message");
    const result = getElement("analysisResult");

    if (!input || !result) return;

    const message = String(input.value ?? "").trim();

    if (!message) {
        renderMessage(result, "No message entered", [
            "Enter a fictional or non-sensitive sample message before starting the investigation."
        ]);
        return;
    }

    if (message.length < 8) {
        renderMessage(result, "Insufficient message content", [
            "The submitted text is too short for a meaningful educational assessment. Enter a longer sample."
        ]);
        return;
    }

    const findings = [];
    const matchedRules = new Set();

    advancedPhishingRules.forEach(rule => {
        rule.pattern.lastIndex = 0;

        const match = rule.pattern.exec(message);

        if (match) {
            matchedRules.add(rule.name);

            findings.push({
                name: rule.name,
                description: rule.description,
                category: rule.category,
                points: rule.points,
                evidence: match[0]
            });
        }
    });

    const urlReport = advancedInspectURLs(message);

    urlReport.findings.forEach(item => {
        const linkMatch = item.description.match(/^Link (\d+)/);

        let evidence = "";

        if (linkMatch) {
            const linkNumber = Number(linkMatch[1]);

            const inspectedLink = urlReport.inspected.find(
                link => link.number === linkNumber
            );

            if (inspectedLink) {
                evidence = inspectedLink.url;
            }
        }

        findings.push({
            ...item,
            evidence
        });
    });

    /*
       Scoring design:
       - Message indicators contribute their assigned points.
       - URL indicators contribute their assigned points.
       - A category cap reduces excessive stacking of similar warnings.
       - The final score is limited to 100.
       - This is an educational heuristic, not a probability.
    */

    const categoryScores = {};

    findings.forEach(item => {
        categoryScores[item.category] =
            (categoryScores[item.category] || 0) + item.points;
    });

    let score = 0;

    Object.values(categoryScores).forEach(categoryScore => {
        score += Math.min(categoryScore, 30);
    });

    score = Math.min(score, 100);

    const risk = getRiskLevel(score);

    const languageFindings = findings.filter(item =>
        ![
            "Connection security",
            "Hidden destination",
            "Unusual destination",
            "URL structure",
            "Domain appearance",
            "Domain structure",
            "URL appearance"
        ].includes(item.category)
    );

    const linkFindings = findings.filter(item =>
        !languageFindings.includes(item)
    );

    const recommendations = advancedGetRecommendations(findings, risk);

    scanTotal++;

    if (risk === "High Risk") {
        highRiskTotal++;
    } else if (risk === "Moderate Risk") {
        moderateRiskTotal++;
    } else if (risk === "Low Risk") {
        lowRiskTotal++;
    } else {
        noWarningTotal++;
    }

    riskyPatternTotal += findings.length;

    setText("scanCount", scanTotal);
    setText("threatCount", riskyPatternTotal);

    clearElement(result);

    const report = makeElement("div", "structured-output advanced-phishing-report");

    report.appendChild(
        createReportHeader(
            "🛡️",
            "CYBERSHIELD — ADVANCED PHISHING INVESTIGATION",
            "Security Lab / Multi-layer message assessment"
        )
    );

    report.appendChild(
        createNotice(
            "INVESTIGATION STATUS",
            "Textual indicators and visible URL characteristics have been examined using local educational rules. No external threat database or live website scan was used.",
            "info"
        )
    );

    const summary = createPanel(
        "OVERALL RISK ASSESSMENT",
        "The score represents the number and weight of warning patterns identified. It is not the probability that a message is fraudulent."
    );

    const summaryRow = makeElement("div", "advanced-risk-summary");

    addInlineStyles(summaryRow, {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "12px"
    });

    const riskLabel = makeElement("strong", "", risk);
    const scoreLabel = makeElement("strong", "", `${score}/100`);

    addInlineStyles(riskLabel, {
        color: getRiskColor(risk),
        fontSize: "1.2rem"
    });

    addInlineStyles(scoreLabel, {
        fontSize: "1.55rem"
    });

    summaryRow.append(riskLabel, scoreLabel);
    summary.append(summaryRow);
    summary.appendChild(createProgressBar(score, getRiskColor(risk)));

    summary.appendChild(
        createBadge(risk.toUpperCase(), getRiskColor(risk))
    );

    report.appendChild(summary);

    report.appendChild(
        createMetricGrid([
            {
                label: "Risk score",
                value: `${score}/100`,
                color: getRiskColor(risk)
            },
            {
                label: "Total indicators",
                value: findings.length,
                color: "#ffbd59"
            },
            {
                label: "Links found",
                value: urlReport.count,
                color: "#56caff"
            },
            {
                label: "Rule matches",
                value: matchedRules.size,
                color: "#a98bff"
            }
        ])
    );

    function addFindingGroup(title, description, groupFindings) {
        const panel = createPanel(title, description);

        if (!groupFindings.length) {
            panel.appendChild(
                createNotice(
                    "No matching indicators",
                    "The current checks did not identify a matching warning pattern in this category. This does not prove that the message is safe.",
                    "success"
                )
            );
        } else {
            groupFindings.forEach((item, index) => {
                panel.appendChild(
                    createFindingCard(
                        item.name,
                        `${item.description} Category: ${item.category}.`,
                        String(index + 1).padStart(2, "0"),
                        item.evidence || ""
                    )
                );
            });
        }

        report.appendChild(panel);
    }

    addFindingGroup(
        "LAYER 1 — MESSAGE LANGUAGE",
        "Checks for pressure, threats, unusual requests and other textual warning patterns.",
        languageFindings
    );

    addFindingGroup(
        "LAYER 2 — URL & DOMAIN INSPECTION",
        "Checks the visible URL structure and selected domain characteristics. The destination website was not opened.",
        linkFindings
    );

    const domainPanel = createPanel(
        "LAYER 3 — LINK INVENTORY",
        "Visible destinations extracted from the submitted message."
    );

    if (!urlReport.inspected.length) {
        domainPanel.appendChild(
            createNotice(
                "No recognisable links found",
                "No HTTP, HTTPS or www-style links were identified in the submitted text.",
                "info"
            )
        );
    } else {
        urlReport.inspected.forEach(item => {
            domainPanel.appendChild(
                createFindingCard(
                    `Link ${item.number}: ${item.host}`,
                    `Protocol: ${item.protocol.replace(":", "").toUpperCase()} | URL length: ${item.length} characters. This is a structural inspection only.`,
                    String(item.number).padStart(2, "0")
                )
            );
        });
    }

    report.appendChild(domainPanel);

    const recommendationPanel = createPanel(
        "LAYER 4 — INVESTIGATION RECOMMENDATIONS",
        "Practical next steps based on the indicators identified."
    );

    recommendations.forEach((recommendation, index) => {
        recommendationPanel.appendChild(
            createFindingCard(
                `Recommendation ${index + 1}`,
                recommendation,
                String(index + 1).padStart(2, "0")
            )
        );
    });

    report.appendChild(recommendationPanel);

    report.appendChild(
        createNotice(
            "SCORING METHODOLOGY",
            "Each matched rule contributes points. Related indicators are grouped by category and each category is capped at 30 points to reduce excessive score inflation. The final score is capped at 100. High Risk begins at 50, Moderate Risk at 25, and Low Risk above zero. These thresholds are educational design choices, not scientifically validated detection rates.",
            "info"
        )
    );

    report.appendChild(
        createNotice(
            "IMPORTANT LIMITATIONS",
            "CYBERSHIELD examines the text and visible URL structure supplied by the user. It does not verify sender identity, resolve shortened links, visit websites, inspect attachments, check domain registration, access threat-intelligence feeds or guarantee message safety. False positives and missed indicators are possible.",
            "warning"
        )
    );

        result.appendChild(report);

    analyzerCompleted = true;
    updateAchievements();

    recordActivity(
        "Advanced Phishing Investigation",
        `${risk} assessment; ${findings.length} indicator(s); ${urlReport.count} link(s) examined.`,
        risk
    );
}

/*
   Override the original analyzer function.
   Existing HTML buttons can continue calling analyzeMessage().
*/
function analyzeMessage() {
    advancedAnalyzeMessage();
}

/* =========================================================
   CYBERSHIELD — CONTENT EXPANSION
   Cyber Academy: 15 additional questions
   Incident Simulator: 7 additional scenarios
========================================================= */

// -------------------- ADDITIONAL QUIZ QUESTIONS --------------------

const additionalQuizQuestions = [
    {
        question: "What is multi-factor authentication (MFA)?",
        options: [
            "Using the same password everywhere",
            "Using two or more verification methods",
            "Changing your username daily",
            "Disabling account notifications"
        ],
        answer: 1,
        explanation: "MFA adds another verification step, making unauthorised account access more difficult."
    },
    {
        question: "Which password practice is safest?",
        options: [
            "Using your birth date",
            "Using one password for every account",
            "Using a long, unique passphrase for each account",
            "Sharing passwords with classmates"
        ],
        answer: 2,
        explanation: "Long, unique passwords reduce the impact of one account being compromised."
    },
    {
        question: "What is a digital footprint?",
        options: [
            "The storage capacity of a device",
            "The trail of information created by online activities",
            "A computer's physical serial number",
            "A type of antivirus software"
        ],
        answer: 1,
        explanation: "Posts, comments, searches and online interactions can contribute to your digital footprint."
    },
    {
        question: "Why should you install software updates?",
        options: [
            "They always increase internet speed",
            "They remove the need for passwords",
            "They can fix security weaknesses and bugs",
            "They make every website trustworthy"
        ],
        answer: 2,
        explanation: "Updates often contain security fixes that help protect devices and applications."
    },
    {
        question: "You receive a friend request from an unfamiliar account using a friend's photo. What should you do?",
        options: [
            "Accept it immediately",
            "Send personal details to confirm identity",
            "Verify the account through another trusted channel",
            "Share the account with everyone"
        ],
        answer: 2,
        explanation: "Impersonation accounts can misuse familiar names and photographs. Verify identity independently."
    },
    {
        question: "What is the safest way to handle app permissions?",
        options: [
            "Allow every permission automatically",
            "Grant only permissions necessary for the app's purpose",
            "Disable all device security settings",
            "Give every app access to your contacts"
        ],
        answer: 1,
        explanation: "Limiting unnecessary permissions helps protect personal information."
    },
    {
        question: "What should you do if you discover that an account may have been accessed without permission?",
        options: [
            "Ignore all account notifications",
            "Share your password with friends",
            "Use the official recovery process and secure the account",
            "Post your account details publicly"
        ],
        answer: 2,
        explanation: "Use the service's official recovery process, update credentials and review account security."
    },
    {
        question: "Which action helps protect important files?",
        options: [
            "Keeping only one copy on one device",
            "Making regular backups in a separate secure location",
            "Sharing all files publicly",
            "Disabling all file protection"
        ],
        answer: 1,
        explanation: "Separate, regularly updated backups can help recover information after accidental loss or device problems."
    },
    {
        question: "What is social engineering?",
        options: [
            "Designing computer hardware",
            "Manipulating people into revealing information or taking unsafe actions",
            "Improving internet connectivity",
            "Creating a computer animation"
        ],
        answer: 1,
        explanation: "Social engineering uses deception or manipulation rather than relying only on technical weaknesses."
    },
    {
        question: "Why should you be careful about posting live location information publicly?",
        options: [
            "It always damages the phone",
            "It can reveal information about your whereabouts",
            "It automatically changes your password",
            "It prevents software updates"
        ],
        answer: 1,
        explanation: "Public location sharing can reveal where someone is or their routine. Review privacy settings before sharing."
    },
    {
        question: "What is the safest response to an unexpected software download prompt?",
        options: [
            "Install it without checking",
            "Disable security warnings",
            "Verify the software and download source first",
            "Forward the download link to others"
        ],
        answer: 2,
        explanation: "Use trusted sources and verify that the software is legitimate before downloading."
    },
    {
        question: "What should you do if someone is being harassed online?",
        options: [
            "Join in and share the posts",
            "Retaliate with abusive messages",
            "Preserve relevant evidence and report it through appropriate channels",
            "Publish the person's private information"
        ],
        answer: 2,
        explanation: "Avoid escalating the situation. Seek help from a trusted adult or appropriate reporting channel."
    },
    {
        question: "What does a privacy policy generally explain?",
        options: [
            "How a service collects and uses information",
            "How to increase screen brightness",
            "How to repair a keyboard",
            "How to improve battery capacity"
        ],
        answer: 0,
        explanation: "A privacy policy describes how an organisation handles personal information."
    },
    {
        question: "Which is a warning sign of a potentially deceptive website?",
        options: [
            "A clear privacy policy",
            "Unexpected requests for sensitive information",
            "A readable layout",
            "A familiar browser interface"
        ],
        answer: 1,
        explanation: "Unexpected requests for passwords, OTPs or financial information deserve careful scrutiny."
    },
    {
        question: "What is the purpose of a screen lock?",
        options: [
            "To prevent all internet threats",
            "To make every application faster",
            "To help prevent unauthorised physical access to a device",
            "To remove the need for backups"
        ],
        answer: 2,
        explanation: "A screen lock adds a layer of protection if a device is lost or left unattended."
    }
];

quizQuestions.push(...additionalQuizQuestions);


// -------------------- ADDITIONAL INCIDENT SCENARIOS --------------------

const additionalIncidentScenarios = [
    {
        title: "Impersonation by Technical Support",
        icon: "🧑‍💻",
        description: "A caller claims to be from technical support and asks you to reveal confidential account information.",
        options: [
            {
                text: "Provide the information because the caller sounds professional.",
                correct: false,
                feedback: "A professional-sounding caller is not proof of identity. Do not disclose confidential information."
            },
            {
                text: "End the conversation and contact support through the official website or app.",
                correct: true,
                feedback: "Correct. Independently verified contact channels are safer."
            },
            {
                text: "Share the conversation and your account details publicly.",
                correct: false,
                feedback: "Keep account information private and report suspicious contact appropriately."
            }
        ]
    },
    {
        title: "Accidental File Sharing",
        icon: "📂",
        description: "You notice that a document containing personal information has accidentally been shared with a wider audience than intended.",
        options: [
            {
                text: "Ignore it because the sharing link already exists.",
                correct: false,
                feedback: "Unnecessary access should be reviewed promptly."
            },
            {
                text: "Review sharing permissions, restrict access and inform the appropriate responsible person.",
                correct: true,
                feedback: "Correct. Limit further access and follow the organisation's reporting process."
            },
            {
                text: "Share the document with even more people.",
                correct: false,
                feedback: "Increasing distribution can expose more information."
            }
        ]
    },
    {
        title: "Unusual Login Notification",
        icon: "🔔",
        description: "You receive an account notification about a login you do not recognise.",
        options: [
            {
                text: "Ignore the notification completely.",
                correct: false,
                feedback: "Unexpected login alerts should be taken seriously."
            },
            {
                text: "Use the official service to review account activity and secure the account.",
                correct: true,
                feedback: "Correct. Check account activity through the official service and follow its security guidance."
            },
            {
                text: "Reply to an unknown message with your password.",
                correct: false,
                feedback: "Never disclose your password in response to an unexpected message."
            }
        ]
    },
    {
        title: "Fake Scholarship Offer",
        icon: "🎓",
        description: "An unfamiliar account announces that you have won a scholarship but demands an unexpected registration payment.",
        options: [
            {
                text: "Pay immediately to avoid losing the opportunity.",
                correct: false,
                feedback: "Unexpected payment demands should be independently verified."
            },
            {
                text: "Check the scholarship through the official institution or organisation.",
                correct: true,
                feedback: "Correct. Verify eligibility, announcements and payment requirements through official sources."
            },
            {
                text: "Send identity documents to the unfamiliar account.",
                correct: false,
                feedback: "Do not send personal documents to an unverified contact."
            }
        ]
    },
    {
        title: "Unfamiliar Application Permissions",
        icon: "📱",
        description: "A simple application requests access to information that does not appear necessary for its stated purpose.",
        options: [
            {
                text: "Allow every permission without checking.",
                correct: false,
                feedback: "Unnecessary permissions can expose personal information."
            },
            {
                text: "Review the permissions and avoid granting unnecessary access.",
                correct: true,
                feedback: "Correct. Permissions should be relevant to the application's function."
            },
            {
                text: "Share your device passcode with the application developer.",
                correct: false,
                feedback: "Never share your device passcode with an application developer."
            }
        ]
    },
    {
        title: "Online Harassment Report",
        icon: "🤝",
        description: "You see repeated abusive messages directed at another student in an online group.",
        options: [
            {
                text: "Forward the messages to make them more widely known.",
                correct: false,
                feedback: "Spreading abusive content can increase harm."
            },
            {
                text: "Avoid joining in, support the affected person and report the behaviour appropriately.",
                correct: true,
                feedback: "Correct. Respond responsibly and seek help from a trusted adult or appropriate authority."
            },
            {
                text: "Publish the person's private information in response.",
                correct: false,
                feedback: "Never retaliate by exposing private information."
            }
        ]
    },
    {
        title: "Lost Device",
        icon: "📱",
        description: "You realise that a device containing access to personal accounts is missing.",
        options: [
            {
                text: "Wait indefinitely without taking precautions.",
                correct: false,
                feedback: "A missing device may create account and information risks."
            },
            {
                text: "Inform a trusted adult if needed, use official device-security tools and secure important accounts.",
                correct: true,
                feedback: "Correct. Follow official recovery and device-security guidance promptly."
            },
            {
                text: "Post your account passwords online to ask for help.",
                correct: false,
                feedback: "Never publish passwords or other confidential account information."
            }
        ]
    }
];

incidentScenarios.push(...additionalIncidentScenarios);

// -------------------- CONTENT EXPANSION CHECK --------------------

console.info(
    `CYBERSHIELD content loaded: ${quizQuestions.length} quiz questions and ${incidentScenarios.length} incident scenarios.`
);


/* =========================================================
   CYBERSHIELD — AWARENESS CENTRE INTERACTIVITY
   Case studies, challenges, myth-vs-fact and safety checklist
========================================================= */

"use strict";

/* -------------------- AWARENESS CENTRE DATA -------------------- */

const awarenessCases = [
    {
        title: "Case Study 01 — The Fake Scholarship",
        scenario: "A student receives a message claiming they have been selected for a scholarship. It asks them to open an unfamiliar link and submit personal information urgently.",
        warningSigns: [
            "Unexpected scholarship announcement",
            "Unfamiliar website address",
            "Request for personal information",
            "Pressure to respond immediately"
        ],
        safestResponse: "Do not open the link or submit information. Verify the scholarship through the school's official communication channels or the organisation's independently verified website.",
        lesson: "Always verify opportunities through official sources. A message that uses urgency or promises rewards deserves careful checking."
    },
    {
        title: "Case Study 02 — The Account Impersonation",
        scenario: "A student receives a message from an account using a friend's name and profile picture. The account asks for a verification code supposedly needed to fix a problem.",
        warningSigns: [
            "A request for a one-time verification code",
            "An unusual request from a familiar contact",
            "A message creating unnecessary urgency",
            "An account identity that has not been verified"
        ],
        safestResponse: "Never share verification codes. Contact the friend through a separate, trusted communication method and report the suspicious account.",
        lesson: "A familiar name or photograph does not prove that an account is genuine. Verification codes should remain private."
    },
    {
        title: "Case Study 03 — The Public File",
        scenario: "A student uploads a school document to a file-sharing service and accidentally enables public access. Anyone with the link may be able to view it.",
        warningSigns: [
            "The sharing setting is set to public",
            "The document contains private information",
            "The link can be accessed without permission",
            "The sharing permissions were never reviewed"
        ],
        safestResponse: "Change the document's access permissions to restricted, remove unnecessary sharing access and inform the appropriate teacher or administrator if private information was exposed.",
        lesson: "Before sharing a file, check who can access it. Use the minimum permissions necessary."
    }
];

/* -------------------- CHALLENGE DATA -------------------- */

const awarenessChallenges = [
    {
        question: "You receive an unexpected message asking you to share a one-time password. What should you do?",
        options: [
            "Share it if the sender sounds convincing",
            "Never share it and verify the request independently",
            "Post it in a group to ask others",
            "Send it only if the message looks official"
        ],
        answer: 1,
        explanation: "Correct! One-time passwords and verification codes are private. Never share them, even with someone claiming to be from a trusted organisation."
    },
    {
        question: "A website address looks similar to a well-known website but contains an extra word. What is the safest action?",
        options: [
            "Enter your details because the name looks familiar",
            "Ignore the difference",
            "Check the official website address independently",
            "Share the link with friends first"
        ],
        answer: 2,
        explanation: "Correct! Lookalike addresses can be misleading. Navigate to the official website independently instead of trusting an unfamiliar link."
    },
    {
        question: "What is the best way to protect an important online account?",
        options: [
            "Use the same password everywhere",
            "Use a strong, unique password and enable multi-factor authentication",
            "Share the password with a friend",
            "Use your name and birth date"
        ],
        answer: 1,
        explanation: "Correct! A unique password reduces the impact of a compromised account. Multi-factor authentication adds another layer of protection."
    },
    {
        question: "You find a USB drive in a public place. What should you do?",
        options: [
            "Plug it into your computer to identify its owner",
            "Use it on a school computer",
            "Give it to a responsible teacher or administrator",
            "Copy its files to your device"
        ],
        answer: 2,
        explanation: "Correct! Unknown storage devices may pose security risks. Hand the device to a responsible authority rather than connecting it to a computer."
    },
    {
        question: "A social media post asks you to share personal details to claim a prize. What should you do?",
        options: [
            "Submit the details quickly",
            "Check the offer through the organisation's official channels",
            "Share the post with everyone",
            "Provide only your phone number"
        ],
        answer: 1,
        explanation: "Correct! Unexpected prize offers may be scams. Verify them through independently located official channels before sharing any information."
    }
];

let awarenessVisitedCases = new Set();
let awarenessChallengeIndex = 0;
let awarenessChallengeScore = 0;
let awarenessChallengeAnswered = false;
let awarenessCompletedChallenges = new Set();

/* -------------------- OVERVIEW COUNTERS -------------------- */

function updateAwarenessOverview() {
    const casesCount = document.getElementById("awarenessCasesCompleted");
    const challengesCount = document.getElementById("awarenessChallengesCompleted");
    const checklistCount = document.getElementById("awarenessChecklistCompleted");

    if (casesCount) {
        casesCount.textContent = awarenessVisitedCases.size;
    }

    if (challengesCount) {
        challengesCount.textContent = awarenessCompletedChallenges.size;
    }

    if (checklistCount) {
        const checkboxes = document.querySelectorAll(".awareness-safety-check");
        const completed = document.querySelectorAll(".awareness-safety-check:checked");
        checklistCount.textContent = `${completed.length}/${checkboxes.length}`;
    }
}

/* -------------------- CASE STUDY ROOM -------------------- */

function loadAwarenessCase(index) {
    const display = document.getElementById("awarenessCaseDisplay");

    if (!display || !Number.isInteger(index) || !awarenessCases[index]) {
        return;
    }

    const caseStudy = awarenessCases[index];

    awarenessVisitedCases.add(index);

    display.innerHTML = `
        <div class="awareness-case-result">
            <h4>${caseStudy.title}</h4>

            <p><strong>Situation</strong></p>
            <p>${caseStudy.scenario}</p>

            <p><strong>Warning signs</strong></p>
            <ul>
                ${caseStudy.warningSigns.map(sign => `<li>${sign}</li>`).join("")}
            </ul>

            <p><strong>Safest response</strong></p>
            <p>${caseStudy.safestResponse}</p>

            <p><strong>Key lesson</strong></p>
            <p>${caseStudy.lesson}</p>
        </div>
    `;

    updateAwarenessOverview();
}

/* -------------------- CYBER SAFETY CHALLENGES -------------------- */

function renderAwarenessChallenge() {
    const number = document.getElementById("awarenessChallengeNumber");
    const score = document.getElementById("awarenessChallengeScore");
    const question = document.getElementById("awarenessChallengeQuestion");
    const optionsContainer = document.getElementById("awarenessChallengeOptions");
    const feedback = document.getElementById("awarenessChallengeFeedback");
    const nextButton = document.getElementById("awarenessChallengeNext");

    if (!question || !optionsContainer) {
        return;
    }

    if (score) {
        score.textContent = awarenessChallengeScore;
    }

    if (awarenessChallengeIndex >= awarenessChallenges.length) {
        if (number) {
            number.textContent = `${awarenessChallenges.length}/${awarenessChallenges.length}`;
        }

        question.textContent = "Challenge complete!";

        optionsContainer.innerHTML = `
            <p>You have completed all five Cyber Safety Challenges.</p>
            <p>Your score: <strong>${awarenessChallengeScore}/${awarenessChallenges.length * 10}</strong></p>
        `;

        if (feedback) {
            feedback.textContent = "Review the explanations and keep practising safe online habits.";
        }

        if (nextButton) {
            nextButton.type = "button";
            nextButton.disabled = false;
            nextButton.textContent = "Restart Challenges";
            nextButton.onclick = restartAwarenessChallenges;
        }

        updateAwarenessOverview();
        return;
    }

    const challenge = awarenessChallenges[awarenessChallengeIndex];

    awarenessChallengeAnswered = false;

    if (number) {
        number.textContent = `${awarenessChallengeIndex + 1}/${awarenessChallenges.length}`;
    }

    question.textContent = challenge.question;
    optionsContainer.innerHTML = "";

    if (feedback) {
        feedback.textContent = "";
    }

    challenge.options.forEach((option, index) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "awareness-challenge-option";
        button.textContent = `${String.fromCharCode(65 + index)}. ${option}`;

        button.addEventListener("click", () => {
            answerAwarenessChallenge(index);
        });

        optionsContainer.appendChild(button);
    });

    if (nextButton) {
        nextButton.type = "button";
        nextButton.disabled = false;
        nextButton.textContent = "Next Challenge";
        nextButton.onclick = nextAwarenessChallenge;
    }

    updateAwarenessOverview();
}

function answerAwarenessChallenge(selectedIndex) {
    if (awarenessChallengeAnswered) {
        return;
    }

    const challenge = awarenessChallenges[awarenessChallengeIndex];
    const optionsContainer = document.getElementById("awarenessChallengeOptions");
    const feedback = document.getElementById("awarenessChallengeFeedback");
    const score = document.getElementById("awarenessChallengeScore");

    if (!challenge || !optionsContainer) {
        return;
    }

    awarenessChallengeAnswered = true;
    awarenessCompletedChallenges.add(awarenessChallengeIndex);

    const buttons = optionsContainer.querySelectorAll("button");

    buttons.forEach((button, index) => {
        button.disabled = true;

        if (index === challenge.answer) {
            button.classList.add("correct");
        } else if (index === selectedIndex) {
            button.classList.add("incorrect");
        }
    });

    const explanation = challenge.explanation.replace(/^Correct!\s*/i, "");

    if (selectedIndex === challenge.answer) {
        awarenessChallengeScore += 10;

        if (feedback) {
            feedback.textContent = `Correct! ${explanation}`;
        }
    } else {
        if (feedback) {
            feedback.textContent = `Not quite. ${explanation}`;
        }
    }

    if (score) {
        score.textContent = awarenessChallengeScore;
    }

    updateAwarenessOverview();
}

function nextAwarenessChallenge() {
    if (awarenessChallengeIndex >= awarenessChallenges.length) {
        restartAwarenessChallenges();
        return;
    }

    if (!awarenessChallengeAnswered) {
        const feedback = document.getElementById("awarenessChallengeFeedback");

        if (feedback) {
            feedback.textContent = "Choose an answer before moving to the next challenge.";
        }

        return;
    }

    awarenessChallengeIndex++;
    renderAwarenessChallenge();
}

function restartAwarenessChallenges() {
    awarenessChallengeIndex = 0;
    awarenessChallengeScore = 0;
    awarenessChallengeAnswered = false;
    awarenessCompletedChallenges.clear();

    renderAwarenessChallenge();
}

/* -------------------- MYTH VS FACT -------------------- */

function toggleAwarenessMyth(card) {
    if (!card) return;

    const answer = card.querySelector(".awareness-myth-answer");
    const label = card.querySelector("span");

    if (!answer || !label) return;

    const isOpening = answer.classList.contains("hidden");

    answer.classList.toggle("hidden");

    label.textContent = isOpening
        ? "CLICK TO HIDE ↑"
        : "CLICK TO REVEAL ↓";
}

/* -------------------- PERSONAL SAFETY CHECKLIST -------------------- */

function updateAwarenessProgress() {
    const checkboxes = document.querySelectorAll(".awareness-safety-check");
    const completed = document.querySelectorAll(".awareness-safety-check:checked");

    const total = checkboxes.length;
    const done = completed.length;
    const percentage = total === 0
        ? 0
        : Math.round((done / total) * 100);

    const progressBar = document.getElementById("awarenessProgressBar");
    const progressText = document.getElementById("awarenessProgressText");

    if (progressBar) {
        progressBar.style.width = `${percentage}%`;
        progressBar.setAttribute("aria-valuenow", String(percentage));
    }

    if (progressText) {
        let message = `${done} of ${total} safety habits completed (${percentage}%)`;

        if (done === total && total > 0) {
            message = "🏆 Excellent! All cyber safety habits completed!";
        } else if (percentage >= 75) {
            message += " — Almost there!";
        } else if (percentage >= 50) {
            message += " — Great progress!";
        } else if (percentage >= 25) {
            message += " — Keep building safe habits!";
        }

        progressText.textContent = message;
    }

    if (progressBar) {
        progressBar.classList.toggle(
            "awareness-progress-complete",
            total > 0 && done === total
        );
    }
    const completionBadge = document.getElementById("awarenessCompletionBadge");

    if (completionBadge) {
        completionBadge.classList.toggle(
            "hidden",
            total === 0 || done !== total
        );
    }
    updateAwarenessOverview();
}

/* -------------------- INITIALISATION -------------------- */

function initialiseAwarenessCentre() {
    renderAwarenessChallenge();
    updateAwarenessProgress();
    updateAwarenessOverview();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialiseAwarenessCentre);
} else {
    initialiseAwarenessCentre();
}

/* =========================================================
   SCHOOL CIRCULAR VERIFICATION LAB
   Fictional educational investigation cases
========================================================= */

function loadSchoolCircular(index) {

    const display = document.getElementById("schoolCircularDisplay");

    if (!display) return;

    const cases = [

        {
            title: "📢 CASE 01 — Examination Notice",

            message: `
                SAINIK SCHOOL AMBIKAPUR

                IMPORTANT EXAMINATION UPDATE

                Students are informed that the examination
                schedule has been changed with immediate effect.

                All students must download the revised timetable
                from the link provided in this message.

                No further confirmation is required.
            `,

            findings: [
                "The message provides no verifiable notice number.",
                "It does not identify an authorised issuing department.",
                "It asks students to trust an external link without verification.",
                "An urgent schedule change should be checked against an official school communication."
            ],

            verdict: "UNVERIFIED — DO NOT RELY ON IT YET",

            action: "Check the official school website or confirm with the authorised school office or teacher before acting."
        },

        {
            title: "🎖️ CASE 02 — Cadet Event Announcement",

            message: `
                CADET EVENT REGISTRATION

                A special inter-school event is being announced.

                Interested cadets must submit their registration
                immediately through the supplied online form.

                The message does not mention an organising authority,
                official circular reference or verified contact person.

                Registration is described as compulsory.
            `,

            findings: [
                "The organising authority is not identified.",
                "No official circular reference is provided.",
                "The compulsory-registration claim is unsupported.",
                "The message does not establish whether the event is genuine."
            ],

            verdict: "SUSPICIOUS — VERIFY BEFORE RESPONDING",

            action: "Confirm the event with the authorised school authority. Do not submit personal information through an unverified form."
        },

        {
            title: "🔐 CASE 03 — Account Verification Alert",

            message: `
                SCHOOL ACCOUNT SECURITY ALERT

                Your school account requires immediate verification.

                Failure to verify may result in temporary account
                restrictions.

                Use the verification link in this message to
                confirm your account details.

                Do not contact the school helpdesk.
            `,

            findings: [
                "The message creates pressure through a threatened account restriction.",
                "It asks the recipient to use an unverified verification link.",
                "It discourages independent confirmation with the school.",
                "It does not identify a verifiable IT or school authority."
            ],

            verdict: "HIGHLY SUSPICIOUS — DO NOT FOLLOW THE LINK",

            action: "Do not enter account details. Contact the authorised school IT support or relevant school authority through a known official channel."
        }

    ];

    if (!Number.isInteger(index) || index < 0 || index >= cases.length) {
        display.innerHTML = `
            <div class="empty-state">
                <h3>Invalid Investigation Case</h3>
                <p>Please select one of the available cases.</p>
            </div>
        `;
        return;
    }

    const selectedCase = cases[index];

    const findingsHTML = selectedCase.findings
        .map(item => `<li>${item}</li>`)
        .join("");

    display.innerHTML = `
        <div class="circular-investigation">

            <span class="live-label">● INVESTIGATION IN PROGRESS</span>

            <h3>${selectedCase.title}</h3>

            <h4>📄 Message Under Investigation</h4>

            <div class="circular-message">
                <pre style="
                    white-space: pre-wrap;
                    font-family: inherit;
                    margin: 0;
                ">${selectedCase.message.trim()}</pre>
            </div>

            <div class="circular-findings circular-warning">
                <h4>🔎 Investigation Findings</h4>
                <ul>${findingsHTML}</ul>
            </div>

            <div class="circular-verdict">
                ⚠️ ${selectedCase.verdict}
            </div>

            <div class="circular-findings circular-safe">
                <h4>🛡️ Recommended Safe Action</h4>
                <p>${selectedCase.action}</p>
            </div>

            <p class="note">
                Remember: A message's appearance alone cannot prove
                whether it is genuine. Verify it independently.
            </p>

        </div>
    `;

    display.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
}
/* =========================================================
   SCHOOL-SPECIFIC PHISHING SCENARIO LIBRARY
   Fictional cadet and staff training examples
========================================================= */

function loadSchoolPhishingSample(index) {

    const messageBox = document.getElementById("message");
    const resultBox = document.getElementById("analysisResult");

    if (!messageBox) return;

    const scenarios = [

        `SAINIK SCHOOL AMBIKAPUR — EXAMINATION UPDATE

An unexpected examination schedule update has been announced.
Open the attached document immediately to view the revised timetable.
No further confirmation is necessary.

Please verify this announcement through an authorised school channel.`,

        `CADET EVENT REGISTRATION NOTICE

A special cadet event registration is now available.
All interested cadets must complete registration immediately.
The message provides no verifiable organiser or official circular reference.

Confirm the event with an authorised school representative before responding.`,

        `STAFF DOCUMENT ACCESS REQUEST

A shared school document requires your review.
The sender has not been independently verified.
The message asks you to open an unfamiliar document-sharing link.

Confirm the sender and document through an established official channel.`,

        `SCHOOL ACCOUNT SECURITY NOTIFICATION

Your school-related account may require a security review.
The message threatens temporary restrictions if you do not act quickly.
It asks you to use an unverified link and discourages independent confirmation.

Contact authorised support through a known channel instead.`
    ];

    if (!Number.isInteger(index) || index < 0 || index >= scenarios.length) {
        return;
    }

    messageBox.value = scenarios[index];

    if (resultBox) {
        resultBox.innerHTML = "";
    }

    messageBox.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    messageBox.focus();
}
