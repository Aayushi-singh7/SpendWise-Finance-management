const { execSync } = require("node:child_process");
const fs = require("node:fs");
const phase = Number(process.argv[2]);
const milestones = [
  "Scaffold and install",
  "MongoDB schemas and configuration",
  "JWT and roles",
  "Transactions and categories",
  "Dashboard and charts",
  "Budgets, goals and scheduler",
  "Category suggestions",
  "Anomalies and forecast",
  "Wellness scoring",
  "Excel and CSV",
  "Admin and audit",
  "Security and performance",
  "Responsive UI",
  "Automated testing",
  "Swagger and CI/CD",
  "Deployment and handoff",
];
if (!milestones[phase - 1]) throw Error("Unknown phase");
execSync("npm run check", { stdio: "inherit" });
execSync(
  'git -c safe.directory="' +
    process.cwd().replaceAll("\\", "/") +
    '" status --short',
  { stdio: "inherit" },
);
fs.mkdirSync("extras", { recursive: true });
fs.appendFileSync(
  "extras/PROGRESS.md",
  "\n- " +
    phase +
    ". " +
    milestones[phase - 1] +
    " passed lint, types, current Jest suite and production builds.\n",
);
