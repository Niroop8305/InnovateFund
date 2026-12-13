"""STEP 5: build the UG Major Project Phase-I report DOCX (KITS Warangal format).
Placeholders <<...>> must be filled with student/guide details."""
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.shared import Inches, Pt

REPO = Path(__file__).resolve().parents[2]
FIG = REPO / "Deliverables" / "figures"
OUT = REPO / "Deliverables" / "Report"
OUT.mkdir(parents=True, exist_ok=True)

doc = Document()

# base style
style = doc.styles["Normal"]
style.font.name = "Times New Roman"
style.font.size = Pt(12)


def p(text, bold=False, align=None, size=None, italic=False, space_after=6):
    par = doc.add_paragraph()
    run = par.add_run(text)
    run.bold = bold
    run.italic = italic
    if size:
        run.font.size = Pt(size)
    if align == "center":
        par.alignment = WD_ALIGN_PARAGRAPH.CENTER
    par.paragraph_format.space_after = Pt(space_after)
    return par


def h1(text):
    par = doc.add_paragraph()
    run = par.add_run(text)
    run.bold = True
    run.font.size = Pt(14)
    par.paragraph_format.space_before = Pt(10)
    par.paragraph_format.space_after = Pt(6)
    return par


def h2(text):
    par = doc.add_paragraph()
    run = par.add_run(text)
    run.bold = True
    run.font.size = Pt(12)
    par.paragraph_format.space_before = Pt(8)
    par.paragraph_format.space_after = Pt(4)
    return par


def bullet(text):
    par = doc.add_paragraph(text, style="List Bullet")
    return par


def page_break():
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


def table(headers, rows, widths=None):
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.style = "Table Grid"
    for j, htext in enumerate(headers):
        cell = t.rows[0].cells[j]
        cell.text = htext
        cell.paragraphs[0].runs[0].bold = True
    for i, row in enumerate(rows, start=1):
        for j, val in enumerate(row):
            t.rows[i].cells[j].text = str(val)
    for row in t.rows:
        for cell in row.cells:
            for par in cell.paragraphs:
                for run in par.runs:
                    run.font.size = Pt(10)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


def figure(name, caption, width=5.8):
    par = doc.add_paragraph()
    par.alignment = WD_ALIGN_PARAGRAPH.CENTER
    par.add_run().add_picture(str(FIG / name), width=Inches(width))
    p(caption, align="center", italic=True, size=10, space_after=10)


# ============================== FRONT MATTER ==============================
for line, bold, size in [
    ("<<PROJECT TITLE: Explainable AI-Driven Crowdfunding Success Prediction and Investor Decision Support (InnovateFund 2.0)>>", True, 16),
    ("A report on major project work phase-I", False, 13),
    ("Submitted in partial fulfillment of the", False, 12),
    ("requirements for the award of the degree of", False, 12),
    ("BACHELOR OF TECHNOLOGY", True, 14),
    ("In", False, 12),
    ("COMPUTER SCIENCE AND ENGINEERING", True, 13),
    ("By", False, 12),
    ("<<STUDENT NAME-1 [B23CSxxx]>>", False, 12),
    ("<<STUDENT NAME-2 [B23CSyyy]>>", False, 12),
    ("<<STUDENT NAME-3 [B23CSzzz]>>", False, 12),
    ("<<STUDENT NAME-4 [B23CSwww]>>", False, 12),
    ("Under the Guidance of", False, 12),
    ("<<Name of the Supervisor>>", True, 12),
    ("<<Designation>>", False, 12),
    ("DEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING", True, 13),
    ("KAKATIYA INSTITUTE OF TECHNOLOGY AND SCIENCE, WARANGAL", True, 13),
    ("(An Autonomous Institute under Kakatiya University, Warangal)", False, 11),
    ("2026-2027", False, 12),
]:
    p(line, bold=bold, align="center", size=size, space_after=10)
page_break()

p("CERTIFICATE", bold=True, align="center", size=14)
p("This is to certify that <<STUDENT NAME-1 [B23CSxxx]>>, <<STUDENT NAME-2 [B23CSyyy]>>, "
  "<<STUDENT NAME-3 [B23CSzzz]>> and <<STUDENT NAME-4 [B23CSwww]>> have carried out the major "
  "project work phase-I on \u201cExplainable AI-Driven Crowdfunding Success Prediction and "
  "Investor Decision Support (InnovateFund 2.0)\u201d under our guidance in partial fulfillment "
  "of the requirements for the award of the degree of Bachelor of Technology in Computer "
  "Science and Engineering.")
p("")
p("<<Sign>>\t\t\t\t\t<<Sign>>")
p("Project Guide\t\t\t\t\tHead of the Department")
p("<<Supervisor Name>>\t\t\t\tDr. P. Niranjan")
p("<<Designation>>\t\t\t\t\tProfessor & Head")
p("Dept. of CSE,\t\t\t\t\tDept. of CSE,")
p("KITS, Warangal.\t\t\t\t\tKITS, Warangal.")
page_break()

p("DECLARATION", bold=True, align="center", size=14)
p("We declare that the work presented in this project report is original and has been carried "
  "out in the Department of Computer Science and Engineering, Kakatiya Institute of "
  "Technology and Science, Warangal under the guidance of our project supervisor. The results "
  "embodied in this report have not been submitted to any other university or institute for "
  "the award of any degree or diploma.")
for n in range(1, 5):
    p(f"<<Sign>>\n<<STUDENT NAME-{n} Roll No. B23CS{'xxx' if n==1 else 'yyy' if n==2 else 'zzz' if n==3 else 'www'}>>")
page_break()

p("ACKNOWLEDGEMENT", bold=True, align="center", size=14)
p("We would like to express our sincere gratitude to our project guide <<Supervisor Name, "
  "Designation>> for the valuable guidance, encouragement and constructive suggestions "
  "throughout this project work.")
p("We extend our sincere thanks to Major Research Group-<<MRG Name>> coordinator for the "
  "support and timely suggestions.")
p("We are grateful to the Major Project Coordinator, CSE, Dr. B. Raghuram, Associate "
  "Professor, for his invaluable guidance and cooperation.")
p("We are immensely thankful to Dr. P. Niranjan, Head of the Department, CSE, KITS Warangal, "
  "for his constant encouragement.")
p("We thank Dr. B. Rama Devi, Dean R&D, for the anti-plagiarism implementation support, and "
  "Prof. K. Ashoka Reddy, Principal, KITS Warangal, for his kind support.")
p("We are indebted to the Management of KITS Warangal and the faculty and non-teaching staff "
  "of the Department of Computer Science and Engineering.")
for n in range(1, 5):
    p(f"<<STUDENT NAME-{n} (B23CSxxx)>>", align="right")
page_break()

p("ABSTRACT", bold=True, align="center", size=14)
p("Crowdfunding platforms such as Kickstarter operate on an all-or-nothing funding model, "
  "making reliable prediction of campaign success valuable both for creators designing "
  "campaigns and for investors evaluating funding opportunities. This project implements and "
  "extends the machine-learning approach of Elitzur et al. (Journal of Business Venturing "
  "Design, 2024) on the ICPSR Kickstarter archive (study 38050), which contains 610,015 "
  "campaign records, of which 539,441 successful or failed campaigns form the binary "
  "classification population. Eleven candidate features were first screened with Chi-square "
  "and Cram\u00e9r's V tests and Mann\u2013Whitney U tests with rank-biserial correlation, "
  "corrected for multiple testing using the Benjamini\u2013Hochberg procedure. All eleven "
  "features were statistically significant, with subcategory (V = 0.351) and goal size "
  "(rank-biserial = \u22120.302) the strongest. A leakage-free six-input model interface "
  "(currency, log-goal, launch year and month, planned duration, subcategory) was transformed "
  "into 188 model-ready features by a preprocessing pipeline fitted on training data only. "
  "Unlike the base paper, which uses a random split, we adopted a strictly chronological "
  "protocol \u2014 training through 2018, calibration on 2019, threshold selection on 2020, "
  "validation on 2021 and a single evaluation on an untouched 2022\u20132023 hold-out of "
  "58,514 campaigns. Logistic Regression, Random Forest, Gradient Boosted Decision Trees "
  "(LightGBM) and a shallow neural network achieved test ROC-AUC of 0.787, 0.789, 0.805 and "
  "0.798 respectively with sigmoid calibration, reproducing the base paper's model ordering "
  "under considerably harder conditions. SHAP-based grouped explanations were integrated "
  "into a production FastAPI microservice called by a MERN platform (React, Node.js/Express, "
  "MongoDB), delivering calibrated probabilities, thresholded decisions and per-campaign "
  "explanations to end users. The project contributes a deployment-oriented evaluation "
  "methodology, a calibrated multi-model inference service, and an explainable "
  "decision-support workflow aligned with UN Sustainable Development Goals 8, 9 and 10.")
page_break()

p("TABLE OF CONTENTS", bold=True, align="center", size=14)
toc_rows = [
    ("ABSTRACT", "v"), ("TABLE OF CONTENTS", "vi"), ("LIST OF FIGURES", "vii"),
    ("LIST OF TABLES", "viii"), ("ACRONYMS", "ix"),
    ("CHAPTER 1  INTRODUCTION", ""), ("1.1 Introduction", ""), ("1.2 Objectives", ""),
    ("1.3 Methodology", ""), ("CHAPTER 2  LITERATURE SURVEY", ""),
    ("CHAPTER 3  IMPLEMENTATION", ""), ("3.1 Algorithms", ""),
    ("3.2 Software Requirement Specifications", ""), ("3.3 Technology Description", ""),
    ("3.4 Proposed System and Architecture", ""), ("3.5 Flow Chart", ""),
    ("CHAPTER 4  EXPERIMENTATION AND RESULTS", ""), ("4.1 Dataset and Audit", ""),
    ("4.2 Statistical Feature Screening", ""), ("4.3 Model Implementation", ""),
    ("4.4 Results and Discussion", ""), ("4.5 Deployment and Integration", ""),
    ("4.6 Test Cases", ""),
    ("CHAPTER 5  SUSTAINABLE DEVELOPMENT GOALS", ""),
    ("CHAPTER 6  CONCLUSION AND FUTURE SCOPE", ""), ("REFERENCES", ""),
]
for name, page in toc_rows:
    p(f"{name}\t\t{page}")
page_break()

p("LIST OF FIGURES", bold=True, align="center", size=14)
for name in ["Fig. 3.1 System architecture of InnovateFund 2.0 prediction service",
             "Fig. 4.1 Success rate by category and currency (statistical layer)",
             "Fig. 4.2 Threshold selection curves on 2020",
             "Fig. 4.3 ROC curves on the 2022\u20132023 final test set",
             "Fig. 4.4 Reliability diagrams on the final test set",
             "Fig. 4.5 Grouped SHAP global importance for the GBDT model"]:
    p(name)
p("LIST OF TABLES", bold=True, align="center", size=14)
for name in ["Table 4.1 Dataset audit summary", "Table 4.2 Statistical screening results",
             "Table 4.3 Chronological evaluation protocol",
             "Table 4.4 Final test results (2022\u20132023)",
             "Table 4.5 Bootstrap 95% confidence intervals (GBDT)",
             "Table 4.6 Comparison with the base paper",
             "Table 4.7 Deployment test cases"]:
    p(name)
p("ACRONYMS", bold=True, align="center", size=14)
for name, full in [("AUC", "Area Under the ROC Curve"), ("API", "Application Programming Interface"),
                   ("BH-FDR", "Benjamini\u2013Hochberg False Discovery Rate"),
                   ("ECE", "Expected Calibration Error"), ("GBDT", "Gradient Boosted Decision Trees"),
                   ("JWT", "JSON Web Token"), ("LR", "Logistic Regression"),
                   ("MLP", "Multi-Layer Perceptron"), ("RF", "Random Forest"),
                   ("ROC", "Receiver Operating Characteristic"), ("SDG", "Sustainable Development Goal"),
                   ("SHAP", "SHapley Additive exPlanations"), ("SRS", "Software Requirements Specification")]:
    p(f"{name}\t: {full}")
page_break()

# ============================== CHAPTER 1 ==============================
h1("CHAPTER 1")
p("INTRODUCTION", bold=True, align="center", size=14)
h2("1.1\tINTRODUCTION")
p("Reward-based crowdfunding lets entrepreneurs raise capital from a large number of small "
  "contributors, with Kickstarter \u2014 the leading platform \u2014 enforcing an all-or-nothing "
  "rule: a campaign receives funds only if it reaches its stated goal. Because creators invest "
  "significant effort and money in preparing a campaign, and backers risk supporting projects "
  "that may fail, an accurate and explainable prediction of the probability of success is "
  "valuable to both sides.")
p("Elitzur, Katz, Muttath and Soberman (2024) demonstrated that machine-learning methods "
  "(boosted trees, random forests, shallow and deep neural networks) outperform standard "
  "binary logit models at predicting Kickstarter campaign success because crowdfunding data "
  "contains threshold, Goldilocks and interaction effects. Their study, however, used a random "
  "train/validation/test split of 108,223 campaigns and reported uncalibrated scores.")
p("InnovateFund 2.0 reproduces and extends this line of work in three directions. First, the "
  "evaluation uses the much larger ICPSR Kickstarter archive (539,441 binary campaigns) under "
  "a strictly chronological protocol in which the model is always tested on years it has never "
  "seen, with post-outcome fields strictly excluded. Second, probabilities are calibrated "
  "(Platt sigmoid) and decision thresholds are optimized and frozen per model instead of using "
  "the default 0.5. Third, the trained models are deployed as an explainable microservice "
  "inside a live MERN web platform, returning per-campaign SHAP explanations to investors and "
  "innovators.")
h2("1.2\tOBJECTIVES")
bullet("Implement the base-paper methodology: statistical screening of candidate features and a comparison of logistic regression with tree ensembles and neural models for Kickstarter success prediction.")
bullet("Strengthen the evaluation with a leakage audit and a chronological, temporally generalizing protocol with calibrated probabilities and frozen decision thresholds.")
bullet("Deploy the best models behind a FastAPI microservice with grouped SHAP explanations, integrated into the existing MERN platform as an investor decision-support feature.")
bullet("Publish the methodology and results as a research paper in IEEE conference style.")
h2("1.3\tMETHODOLOGY")
p("The work proceeded in five stages: (1) dataset audit \u2014 verification of outcomes, date "
  "parsing, missing-value decisions and leakage identification; (2) statistical layer \u2014 "
  "Chi-square with Cram\u00e9r's V and Mann\u2013Whitney U with rank-biserial correlation, "
  "Benjamini\u2013Hochberg FDR correction; (3) machine-learning pipeline \u2014 a leakage-safe "
  "preprocessing pipeline fitted on training data only, producing 188 encoded features from "
  "six raw inputs, chronological training, sigmoid calibration on 2019, threshold selection "
  "on 2020, validation on 2021 and a single evaluation on 2022\u20132023; (4) explainability "
  "\u2014 SHAP contributions aggregated back to the six original inputs; and (5) deployment "
  "\u2014 a FastAPI inference service consumed by the Node.js/Express backend of the MERN "
  "platform and surfaced in a React prediction view. Report preparation and plagiarism "
  "checking concluded the phase.")
page_break()

# ============================== CHAPTER 2 ==============================
h1("CHAPTER 2")
p("LITERATURE SURVEY", bold=True, align="center", size=14)
h2("2.1\tOVERVIEW")
p("Crowdfunding success prediction has been studied from both economic and machine-learning "
  "perspectives. Mollick (2014) provided the foundational descriptive analysis of Kickstarter "
  "dynamics, showing that success is strongly related to goal size, duration, category and "
  "project quality signals. Kuppuswamy and Bayus (2017) analysed backer dynamics over a "
  "campaign's life cycle, establishing temporal selection effects that motivate "
  "time-aware evaluation.")
p("The base paper, Elitzur et al. (2024), compared boosted trees, random forests, shallow "
  "neural networks and deep CNNs against a nominal logistic model on 108,223 Kickstarter "
  "campaigns (2013\u20132016) with a random 50/25/25 split. Their test AUCs were 0.83 "
  "(logit), 0.89 (random forest), 0.92 (boosted trees) and 0.91 (deep CNN); adding text "
  "variables raised the boosted-tree AUC to 0.93 (differences significant at p < 0.0001). "
  "Crucially, they explain why machine learning wins: threshold effects (a minimum level of "
  "a lever is needed), Goldilocks effects (an optimal intermediate level) and interaction "
  "effects, which linear logit models cannot represent.")
p("Subsequent explainability work enables these effects to be surfaced per prediction: "
  "Lundberg and Lee (2017) proposed SHAP, a unified Shapley-value framework with efficient "
  "exact algorithms for tree ensembles. Calibration of classifier outputs into honest "
  "probabilities follows Platt (1999), and multiplicity control follows Benjamini and "
  "Hochberg (1995). LightGBM (Ke et al., 2017) provides a highly efficient gradient-boosting "
  "implementation, and scikit-learn (Pedregosa et al., 2011) supplies the random forest, "
  "linear and neural baselines used here.")
p("Relative to this literature, the present project contributes a chronologically evaluated, "
  "calibrated and deployed replication at five times the base paper's sample size, with "
  "per-campaign explanations exposed to end users of a live platform.")
page_break()

# ============================== CHAPTER 3 ==============================
h1("CHAPTER 3")
p("IMPLEMENTATION", bold=True, align="center", size=14)
p("In this chapter, the algorithms used, software and hardware requirements, the technology "
  "stack, the proposed system architecture and the workflow are described.")
h2("3.1\tALGORITHMS")
p("The following supervised classification algorithms are compared:")
bullet("Logistic Regression (linear baseline, as in the base paper's nominal logit)")
bullet("Random Forest (bagged tree ensemble)")
bullet("LightGBM \u2014 Gradient Boosted Decision Trees (the base paper's best family)")
bullet("Shallow Multi-Layer Perceptron (neural baseline)")
h2("3.1.1\tLOGISTIC REGRESSION")
p("Logistic regression models the log-odds of success as a linear function of the encoded "
  "features. It is fully interpretable through coefficients and serves as the linear "
  "baseline. Advantages: simple, fast, well-calibrated coefficients; Disadvantages: cannot "
  "capture threshold, Goldilocks or interaction effects without manual feature engineering.")
h2("3.1.2\tRANDOM FOREST")
p("A random forest averages many decision trees grown on bootstrap samples with random "
  "feature subsets (Breiman, 2001). Advantages: captures non-linearities and interactions, "
  "robust to outliers, low tuning burden. Disadvantages: larger model size, slower "
  "inference, individual trees are uninterpretable (mitigated here by SHAP).")
h2("3.1.3\tLIGHTGBM (GRADIENT BOOSTED DECISION TREES)")
p("LightGBM grows decision trees leaf-wise with histogram-based split finding, which makes "
  "it fast on large datasets while capturing complex non-linear structure (Ke et al., 2017). "
  "Advantages: state-of-the-art tabular accuracy, efficient training, native handling of "
  "sparse inputs. Disadvantages: more sensitive to hyperparameters, can overfit small "
  "leaves \u2014 mitigated with a conservative configuration (400 trees, learning rate 0.05, "
  "63 leaves, minimum 200 samples per leaf).")
h2("3.1.4\tSHALLOW MULTI-LAYER PERCEPTRON")
p("A two-hidden-layer feed-forward network (64 and 32 ReLU units) trained with Adam and "
  "early stopping on a held-out fraction of the training data only. Advantages: universal "
  "approximation, smooth probability surfaces. Disadvantages: more epochs and scaling "
  "sensitivity; per-request SHAP explanations are computationally heavier than for trees.")
h2("3.1.5\tSTATISTICAL SCREENING AND CALIBRATION")
p("Categorical features were tested with Chi-square tests of independence, effect size "
  "reported as Cram\u00e9r's V; numeric features with Mann\u2013Whitney U tests, effect size "
  "as rank-biserial correlation. All p-values were corrected for multiple testing with "
  "Benjamini\u2013Hochberg FDR. Class probabilities were calibrated with Platt scaling "
  "(a logistic regression fitted on the model's log-odds using 2019 data), and decision "
  "thresholds were selected on 2020 by maximizing F1 (ties broken by balanced accuracy, then "
  "closeness to 0.5) over a grid of 0.10\u20130.90 in steps of 0.01.")
h2("3.2\tSOFTWARE REQUIREMENT SPECIFICATIONS")
h2("3.2.1\tHARDWARE REQUIREMENTS")
table(["Item", "Requirement"], [
    ("Processor", "Intel Core i5 or equivalent (multi-core recommended)"),
    ("RAM", "8 GB minimum (16 GB recommended for training)"),
    ("Storage", "50 GB+ free space"),
    ("GPU", "Not required (CPU training suffices)"),
])
h2("3.2.2\tSOFTWARE REQUIREMENTS")
table(["Layer", "Technology"], [
    ("Frontend", "React 18, Vite, Tailwind CSS"),
    ("Backend gateway", "Node.js, Express.js, Socket.IO"),
    ("Database", "MongoDB with Mongoose"),
    ("ML microservice", "Python 3.13, FastAPI, Uvicorn"),
    ("ML libraries", "scikit-learn 1.6.1, LightGBM, SHAP, pandas, NumPy"),
    ("Realtime/storage", "Socket.IO chat, Firebase Storage & Cloud Messaging"),
    ("Auth/security", "JWT + bcrypt, Helmet, rate limiting, Joi validation"),
])
h2("3.3\tTECHNOLOGY DESCRIPTION")
p("React provides the component-based frontend, including the new Campaign Success "
  "Prediction view with grouped SHAP contribution bars. Node.js with Express hosts the "
  "platform REST API; a dedicated gateway route validates campaign inputs (rejecting any "
  "post-outcome leakage field with HTTP 400), computes the log-goal transform "
  "log(1 + GOAL_IN_USD) in Node, and forwards only the six whitelisted inputs to the "
  "Python service. FastAPI exposes /health, /ready and /predict with strict Pydantic "
  "validation (extra fields forbidden), returning calibrated probabilities, thresholds and "
  "grouped SHAP explanations for every deployed model. MongoDB stores users, ideas and "
  "workflows; JWT-protected routes and Helmet/rate-limiting middleware preserve the "
  "existing Phase-I security posture.")
h2("3.4\tPROPOSED SYSTEM AND ARCHITECTURE")
p("The prediction service is a separate FastAPI microservice (never duplicating Python "
  "logic in Node) called over HTTP by the Express backend. The frozen inference bundle "
  "contains the preprocessing pipeline and all four calibrated models with their frozen "
  "thresholds. Figure 3.1 shows the deployment architecture and data flow.")
figure("fig_system_architecture.png", "Fig. 3.1 System architecture of the InnovateFund 2.0 prediction service")
h2("3.5\tFLOW CHART (EVALUATION PROTOCOL)")
p("The evaluation protocol is strictly chronological: campaigns launched through 2018 train "
  "the models; 2019 campaigns fit the sigmoid calibrators; 2020 campaigns select the frozen "
  "decision thresholds; 2021 campaigns provide forward validation; and the 2022\u20132023 "
  "hold-out is evaluated exactly once after the protocol is frozen. This design eliminates "
  "temporal leakage and measures true generalization to future years, unlike the random "
  "split of the base paper.")
page_break()

# ============================== CHAPTER 4 ==============================
h1("CHAPTER 4")
p("EXPERIMENTATION AND RESULTS", bold=True, align="center", size=14)
h2("4.1\tDATASET AND AUDIT")
p("The ICPSR Kickstarter archive (study 38050, version 3) contains 610,015 campaign records "
  "with 20 variables. Restricting to campaigns that ended as successful or failed yields the "
  "binary population of 539,441 campaigns (251,769 successful, 46.67% prevalence). Post-outcome "
  "fields (PLEDGED_IN_USD, PLEDGED_IN_ORIGINAL_CURRENCY, BACKERS_COUNT, STATE and identifier/"
  "name fields) were excluded from all model inputs. Dates were parsed with a dual-format "
  "parser (ISO and month/day/year) yielding zero unparseable launch dates in the modeling "
  "frame; five zero/negative-goal records were retained with log1p handling. The "
  "preprocessing pipeline (one-hot encoding of currency and subcategory plus standardized "
  "numerics) was fitted on training data only and produces exactly 188 features from six raw "
  "inputs.")
table(["Split", "Period", "Campaigns", "Success prevalence"], [
    ("Training", "through 2018-12-31", "379,977", "41.4%"),
    ("Calibration / thresholds / validation", "2019 / 2020 / 2021", "100,950", "57.1%"),
    ("Final test (untouched)", "2022-01-01 \u2013 2023", "58,514", "63.1%"),
], )
p("", space_after=0)
h2("4.2\tSTATISTICAL FEATURE SCREENING")
p("Eleven candidate features were screened; all are significant after BH-FDR correction "
  "(adjusted p < 0.001). Subcategory shows the strongest association (Cram\u00e9r's V = "
  "0.351), followed by category (0.236), county (0.209) and goal size (rank-biserial "
  "\u22120.302). Launch month is significant but very weak (V = 0.040). The six-feature "
  "model interface retains the strongest pre-launch predictors available at prediction time.")
table(["Feature", "Type", "Test", "Effect size", "Interpretation"], [
    ("SUBCATEGORY", "Categorical", "Chi-square", "V = 0.351", "Strongest association"),
    ("CATEGORY", "Categorical", "Chi-square", "V = 0.236", "Significant"),
    ("GOAL_IN_USD", "Numeric", "Mann\u2013Whitney U", "\u22120.302", "Moderate effect"),
    ("GOAL_IN_ORIGINAL_CURRENCY", "Numeric", "Mann\u2013Whitney U", "\u22120.289", "Moderate effect"),
    ("COUNTY_GROUPED", "Categorical", "Chi-square", "V = 0.209", "Moderate; high cardinality"),
    ("COUNTRY_GROUPED", "Categorical", "Chi-square", "V = 0.149", "Significant"),
    ("LAUNCH_YEAR", "Categorical", "Chi-square", "V = 0.155", "Small effect"),
    ("STATE_GROUPED", "Categorical", "Chi-square", "V = 0.143", "Small effect"),
    ("DURATION_DAYS", "Numeric", "Mann\u2013Whitney U", "\u22120.148", "Small-to-moderate"),
    ("PROJECT_CURRENCY", "Categorical", "Chi-square", "V = 0.071", "Small effect"),
    ("LAUNCH_MONTH", "Categorical", "Chi-square", "V = 0.040", "Very small effect"),
])
figure("fig_statistical_layer.png", "Fig. 4.1 Observed success rates by category and currency", width=6.2)
h2("4.3\tMODEL IMPLEMENTATION")
p("All models were trained on the 188-feature training matrix through 2018 with fixed "
  "hyperparameters (LightGBM: 400 trees, learning rate 0.05, 63 leaves, min 200 samples per "
  "leaf; MLP: two ReLU layers of 64 and 32 units with Adam and early stopping; Random "
  "Forest and Logistic Regression as previously frozen). Sigmoid calibrators were fitted on "
  "2019 predictions; thresholds were selected on 2020 (Logistic Regression 0.35 and Random "
  "Forest 0.34 as previously frozen; LightGBM 0.34; MLP 0.36) and frozen before the test "
  "evaluation. The archived results were independently reproduced from the raw dataset with "
  "maximum absolute probability difference of 3\u00d710\u207b\u00b9\u2076, confirming exact "
  "pipeline fidelity.")
figure("fig_threshold_f1.png", "Fig. 4.2 F1 versus decision threshold on the 2020 selection year; dotted lines mark the frozen thresholds")
h2("4.4\tRESULTS AND DISCUSSION")
p("Table 4.4 reports the single final evaluation on the untouched 2022\u20132023 hold-out "
  "(58,514 campaigns). LightGBM achieves the best ROC-AUC (0.805) and F1 (0.819), improving "
  "on the random forest by +0.017 AUC and on the logistic baseline by +0.019. The MLP "
  "achieves the best calibration (ECE 0.038). The model ordering matches the base paper "
  "(GBDT > RF > logit \u2248 NN), although absolute values are lower because the chronological "
  "protocol requires generalization to unseen years with rising success prevalence "
  "(41.4% in training vs 63.1% in test).")
table(["Model", "Threshold", "ROC-AUC", "Avg Precision", "Brier", "ECE(10)", "F1", "Precision", "Recall"], [
    ("Logistic Regression", "0.35", "0.78690", "0.85253", "0.17804", "0.04778", "0.81417", "0.72502", "0.92833"),
    ("Random Forest", "0.34", "0.78881", "0.85237", "0.17783", "0.04454", "0.81530", "0.71761", "0.94377"),
    ("GBDT (LightGBM)", "0.34", "0.80546", "0.86641", "0.17096", "0.04751", "0.81938", "0.73593", "0.92418"),
    ("Shallow MLP", "0.36", "0.79769", "0.85636", "0.17342", "0.03807", "0.81475", "0.70948", "0.95670"),
])
figure("fig_roc_test.png", "Fig. 4.3 ROC curves on the 2022\u20132023 final test set", width=4.8)
figure("fig_calibration_test.png", "Fig. 4.4 Reliability diagrams on the final test set (10 equal-width bins)", width=4.8)
table(["GBDT metric (frozen threshold 0.34)", "Estimate", "95% CI lower", "95% CI upper"], [
    ("F1", "0.81938", "0.81759", "0.82143"),
    ("Precision", "0.73593", "0.73357", "0.73835"),
    ("Recall", "0.92418", "0.92153", "0.92677"),
    ("Balanced accuracy", "0.67895", "0.67533", "0.68274"),
    ("Accuracy", "0.74304", "0.74010", "0.74619"),
])
table(["Aspect", "Base paper (Elitzur et al., 2024)", "InnovateFund 2.0"], [
    ("Dataset", "108,223 campaigns", "539,441 campaigns"),
    ("Split", "Random 50/25/25", "Chronological (test = 2022\u20132023)"),
    ("Test AUC: logit / best model", "0.83 / 0.92 (GBDT)", "0.787 / 0.805 (GBDT)"),
    ("Calibration", "None", "Sigmoid on 2019 (Brier \u2264 0.178, ECE \u2264 0.048)"),
    ("Threshold", "Default 0.5", "Optimized per model on 2020 and frozen"),
    ("Leakage control", "Not audited", "Post-outcome fields excluded and schema-enforced"),
    ("Explainability", "Feature importance / PDP", "Per-campaign grouped SHAP"),
    ("Deployment", "None", "FastAPI microservice + MERN platform"),
])
figure("fig_shap_gbdt_summary.png", "Fig. 4.5 Grouped global SHAP importance for the GBDT model (1,000 test campaigns)")
p("The grouped SHAP profile identifies SUBCATEGORY as the dominant driver, followed by "
  "GOAL_USD_LOG1P and PLANNED_DURATION_DAYS \u2014 consistent with both the statistical "
  "layer and the base paper's emphasis on goal and duration effects. Launch-year "
  "contribution confirms temporal pattern learning, motivating the chronological protocol "
  "and future drift monitoring.")
h2("4.5\tDEPLOYMENT AND INTEGRATION")
p("The frozen inference bundle (version 2.0.0) packages the preprocessing pipeline and all "
  "four calibrated models. The FastAPI service exposes GET /health, GET /ready and POST "
  "/predict with strict schema validation (extra and post-outcome fields rejected with HTTP "
  "422). The Express gateway route POST /api/predictions authenticates users, validates "
  "inputs, rejects leakage fields with HTTP 400, computes the log-goal in Node and forwards "
  "only whitelisted inputs; it maps service downtime to a clean HTTP 502 without crashing. "
  "The React Campaign Success Prediction view renders the GBDT calibrated probability, the "
  "thresholded outcome badge, all-model comparison and grouped SHAP contribution bars with "
  "explicit interpretive disclaimers. The frontend production build completes with zero "
  "errors.")
h2("4.6\tTEST CASES")
table(["#", "Test case", "Expected", "Observed"], [
    ("1", "GET /health (FastAPI)", "200 ok", "200 {status: ok}"),
    ("2", "GET /ready (bundle loaded)", "200 ready", "200 {status: ready}"),
    ("3", "POST /predict valid campaign", "200 with probabilities, thresholds, SHAP", "200, all 4 models"),
    ("4", "POST /predict missing field", "422 validation error", "422 Field required"),
    ("5", "POST /predict leakage field (PLEDGED_IN_USD)", "422 rejected", "422 extra_forbidden"),
    ("6", "POST /api/predictions leakage field", "400 rejected", "400 rejectedFields"),
    ("7", "POST /api/predictions negative goal", "400", "400 validation error"),
    ("8", "ML service stopped, gateway call", "502 no crash", "502 ML_SERVICE_UNAVAILABLE"),
    ("9", "GET /api/predictions/status (service down)", "flag false", "mlServiceReady: false"),
    ("10", "Frontend production build", "no errors", "vite build success"),
])
page_break()

# ============================== CHAPTER 5 ==============================
h1("CHAPTER 5")
p("SUSTAINABLE DEVELOPMENT GOALS OF THE PROJECT", bold=True, align="center", size=14)
h2("SDG 8: DECENT WORK AND ECONOMIC GROWTH")
p("Crowdfunding is a financing channel for entrepreneurs and micro-enterprises. By giving "
  "creators an evidence-based, explainable estimate of success probability before launch, "
  "the system helps allocate creative effort more productively and supports productive "
  "entrepreneurship, directly supporting decent work creation and economic growth.")
h2("SDG 9: INDUSTRY, INNOVATION AND INFRASTRUCTURE")
p("The project demonstrates a modern, resilient digital-innovation infrastructure: a "
  "reproducible machine-learning pipeline with pre-registered evaluation, a separately "
  "deployed inference microservice, and disciplined API integration between a Python ML "
  "service and a Node.js platform. The architecture and frozen artifacts are reusable for "
  "future platform-scale decision-support services.")
h2("SDG 10: REDUCED INEQUALITIES")
p("First-time creators and investors without analytics expertise receive the same "
  "transparent, plain-language explanations (SHAP contribution bars) that expert analysts "
  "would derive. By lowering the information asymmetry between experienced and novice "
  "campaigners, and by exposing model limitations honestly (historical Kickstarter patterns "
  "only, no guarantee of success), the system promotes more equitable access to financing "
  "insights.")
h2("RESPONSIBLE AI PRACTICES")
p("Post-outcome leakage fields are structurally excluded at every layer; SHAP values are "
  "labelled as explaining the pre-calibration model score; and every prediction view states "
  "that estimates reflect 2009\u20132023 Kickstarter patterns and do not constitute "
  "investment advice.")
page_break()

# ============================== CHAPTER 6 ==============================
h1("CHAPTER 6")
p("CONCLUSION AND FUTURE SCOPE", bold=True, align="center", size=14)
h2("6.1\tCONCLUSION")
p("The project implemented the base paper's machine-learning methodology on a dataset five "
  "times larger, under a strictly chronological, leakage-free, calibrated evaluation "
  "protocol, and deployed the resulting models as an explainable decision-support service "
  "inside a live MERN platform. Gradient-boosted trees proved the strongest model (test "
  "ROC-AUC 0.805, F1 0.819 at the frozen threshold 0.34), reproducing the base paper's "
  "model ordering; the calibrated probabilities are honest (Brier 0.171, ECE 0.048). "
  "Statistical screening, SHAP explanations and the deployment architecture together "
  "deliver a complete, reproducible and responsible pipeline from raw archive to end-user "
  "explanation.")
h2("6.2\tFUTURE SCOPE")
bullet("Add text features (campaign title and blurb, TF-IDF or sentence embeddings), which the base paper showed significantly improve AUC (+0.007 on test, p < 0.0001).")
bullet("Analyse threshold and Goldilocks effects with SHAP dependence plots, connecting model behaviour to the base paper's managerial theory.")
bullet("Incorporate geographic features (country, state, county) that were significant in the statistical layer.")
bullet("Monitor temporal drift and schedule recalibration for post-2023 campaigns.")
bullet("Extend the platform with an investor-facing recommendation layer that converts SHAP contributions into concrete campaign-improvement suggestions.")
page_break()

# ============================== REFERENCES ==============================
h1("REFERENCES")
refs = [
    "[1] R. Elitzur, N. Katz, P. Muttath, and D. Soberman, \u201cThe power of machine learning methods to predict crowdfunding success: Accounting for complex relationships efficiently,\u201d Journal of Business Venturing Design, vol. 3, 100022, 2024.",
    "[2] ICPSR, \u201cKickstarter Campaigns, 2009\u20132023 (ICPSR 38050), Version 3, DS1,\u201d Inter-university Consortium for Political and Social Research, Ann Arbor, MI, 2024.",
    "[3] E. Mollick, \u201cThe dynamics of crowdfunding: An exploratory study,\u201d Journal of Business Venturing, vol. 29, no. 1, pp. 1\u201316, 2014.",
    "[4] V. Kuppuswamy and B. L. Bayus, \u201cDoes my contribution to your crowdfunding project matter?\u201d Journal of Business Venturing, vol. 32, no. 1, pp. 72\u201389, 2017.",
    "[5] S. M. Lundberg and S.-I. Lee, \u201cA unified approach to interpreting model predictions,\u201d in Advances in Neural Information Processing Systems 30, 2017, pp. 4765\u20134774.",
    "[6] L. Breiman, \u201cRandom forests,\u201d Machine Learning, vol. 45, no. 1, pp. 5\u201332, 2001.",
    "[7] G. Ke et al., \u201cLightGBM: A highly efficient gradient boosting decision tree,\u201d in Advances in Neural Information Processing Systems 30, 2017, pp. 3146\u20133154.",
    "[8] J. Platt, \u201cProbabilistic outputs for support vector machines and comparisons to regularized likelihood methods,\u201d in Advances in Large Margin Classifiers, MIT Press, 1999.",
    "[9] Y. Benjamini and Y. Hochberg, \u201cControlling the false discovery rate: A practical and powerful approach to multiple testing,\u201d Journal of the Royal Statistical Society B, vol. 57, no. 1, pp. 289\u2013300, 1995.",
    "[10] F. Pedregosa et al., \u201cScikit-learn: Machine learning in Python,\u201d Journal of Machine Learning Research, vol. 12, pp. 2825\u20132830, 2011.",
    "[11] T. O. Ram\u00edrez, \u201cFastAPI,\u201d 2024. [Online]. Available: https://fastapi.tiangolo.com",
    "[12] F. Pedregosa and G. Varoquaux et al., \u201cNode.js and Express documentation,\u201d OpenJS Foundation, 2024. [Online]. Available: https://expressjs.com",
]
for r in refs:
    p(r, size=11, space_after=4)

doc.save(OUT / "InnovateFund_MajorProject_Phase1_Report.docx")
print("Report saved:", OUT / "InnovateFund_MajorProject_Phase1_Report.docx")
