# WebFailure Lab

## An AI-Powered Interactive Web Reliability and Network Failure Simulation Platform

**Web Technology Compensatory Capstone Project**

![Python](https://img.shields.io/badge/Python-Backend-blue)
![Flask](https://img.shields.io/badge/Flask-Web_Framework-black)
![JavaScript](https://img.shields.io/badge/JavaScript-Frontend-yellow)
![SQLite](https://img.shields.io/badge/SQLite-Database-blue)
![Gemini AI](https://img.shields.io/badge/Gemini-AI_Integration-purple)
![Pytest](https://img.shields.io/badge/Testing-Pytest-green)
![Project](https://img.shields.io/badge/Project-Web_Technology-orange)

---

## Abstract

WebFailure Lab is an interactive, full-stack web application developed to simulate, analyze, and understand the behaviour of modern web applications under various network and server failure conditions.

Modern web applications depend on reliable communication between clients, servers, databases, and external APIs. However, real-world applications frequently encounter unexpected failures such as slow network connections, server unavailability, invalid requests, authentication failures, request timeouts, and temporary service interruptions.

WebFailure Lab provides a controlled testing environment in which these failure scenarios can be intentionally generated and analyzed without affecting external websites or production systems.

The platform enables users to execute HTTP requests, configure artificial response delays, measure actual request latency, inspect HTTP responses, analyze historical performance, and explore application recovery mechanisms.

The system integrates Google Gemini AI to provide intelligent troubleshooting recommendations, including error explanations, possible causes, recommended solutions, preventive measures, and example error-handling code.

To ensure continued functionality during external AI service failures, the application includes a built-in rule-based troubleshooting mechanism.

Developed using HTML, CSS, JavaScript, Python Flask, SQLite, REST APIs, Chart.js, and Gemini AI, WebFailure Lab demonstrates important concepts in web technology, software engineering, API communication, fault tolerance, and application reliability.

---

## Table of Contents

1. Introduction
2. Background
3. Problem Statement
4. Motivation
5. Project Objectives
6. Project Scope
7. Existing System
8. Proposed System
9. Application Screenshot
10. Key Features
11. Technology Stack
12. System Architecture
13. Application Modules
14. Supported Failure Scenarios
15. Application Workflow
16. Frontend Implementation
17. Backend Implementation
18. REST API Architecture
19. Database Management
20. Network Failure Simulation
21. Response Time Measurement
22. Recovery Mechanisms
23. Artificial Intelligence Integration
24. Automatic Fallback Mechanism
25. Performance Analytics
26. Offline Functionality
27. Security Implementation
28. Project Structure
29. System Requirements
30. Installation and Setup
31. Environment Configuration
32. Running the Application
33. Testing and Validation
34. Experimental Results
35. Technical Challenges and Solutions
36. Project Innovation
37. Real-World Applications
38. Advantages
39. Limitations
40. Future Enhancements
41. Learning Outcomes
42. Demonstration Guide
43. Frequently Asked Questions
44. Viva Questions
45. Documentation
46. Conclusion
47. Author

---

# 1. Introduction

Web applications have become an essential component of modern digital infrastructure.

Applications used in online banking, education, healthcare, e-commerce, communication, business management, entertainment, and government services depend on effective communication between users and servers.

A typical web application consists of a frontend interface, backend application logic, communication protocols, databases, and external services.

Although applications are generally designed to operate successfully, they may encounter unexpected failures during execution.

Examples include:

- Slow internet connections.
- Unavailable backend servers.
- Invalid API requests.
- Authentication failures.
- Permission restrictions.
- Database connection problems.
- Request timeouts.
- Network interruptions.
- Excessive request traffic.
- Third-party API failures.

These failures can reduce application reliability and negatively affect the user experience.

Therefore, developers must understand how web applications behave during failures and how appropriate recovery mechanisms can be implemented.

WebFailure Lab provides an interactive environment for exploring these concepts through controlled simulations.

---

# 2. Background

Web communication is primarily based on the client-server model.

The client, usually a web browser, sends an HTTP request to a server. The server processes the request and returns an HTTP response.

Each HTTP response contains information such as:

- Status code.
- Response headers.
- Response body.
- Content type.
- Server-generated information.

Under normal circumstances, the server processes the request successfully and returns the requested information.

However, unexpected conditions may cause the server to return error responses.

For example:

- HTTP 400 indicates an invalid request.
- HTTP 404 indicates a missing resource.
- HTTP 500 indicates an unexpected server-side problem.
- HTTP 503 indicates temporary service unavailability.

Understanding these responses is essential for developing reliable web applications.

WebFailure Lab converts theoretical networking and HTTP concepts into practical experiments.

---

# 3. Problem Statement

Traditional web development projects primarily focus on successful application functionality.

Students frequently develop applications such as:

- E-commerce websites.
- Student management systems.
- Expense trackers.
- Task management platforms.
- Online booking systems.

These projects demonstrate important development concepts but may provide limited exposure to application failure handling.

In real-world environments, web applications cannot always guarantee successful execution.

Unexpected failures may occur because of network problems, server errors, invalid requests, external service interruptions, or insufficient resources.

There is a need for a centralized educational platform that allows users to generate controlled failures, measure their effects, inspect HTTP responses, understand potential causes, and study appropriate recovery mechanisms.

WebFailure Lab addresses this problem by integrating failure simulation, request monitoring, performance analysis, database storage, recovery demonstrations, and intelligent troubleshooting into a single web application.

---

# 4. Motivation

The motivation behind WebFailure Lab is to explore an important but frequently overlooked aspect of web development: application reliability.

Developing an application that works successfully is only one part of software engineering.

A reliable application must also respond appropriately when failures occur.

For example, if an online shopping website experiences a temporary server failure, it should display a meaningful error message instead of becoming completely unusable.

Similarly, if an external API becomes unavailable, the application should provide alternative functionality wherever possible.

WebFailure Lab demonstrates these principles through practical experiments.

The project encourages students to understand failures as an essential part of application development rather than treating them only as unexpected problems.

---

# 5. Project Objectives

The primary objective is to develop an interactive platform for understanding web application behaviour under failure conditions.

The specific objectives are:

1. Develop a functional full-stack web application.
2. Implement client-server communication using HTTP.
3. Create REST API endpoints using Flask.
4. Simulate different HTTP status codes.
5. Introduce configurable response delays.
6. Measure browser-observed request latency.
7. Demonstrate asynchronous JavaScript programming.
8. Analyze successful and failed requests.
9. Implement controlled retry mechanisms.
10. Demonstrate request cancellation.
11. Understand network connectivity failures.
12. Store simulation results in SQLite.
13. Generate performance analytics.
14. Display detailed request and response information.
15. Integrate Google Gemini AI.
16. Generate intelligent troubleshooting recommendations.
17. Implement automatic fallback mechanisms.
18. Protect sensitive API credentials.
19. Support offline functionality demonstrations.
20. Implement automated software testing.
21. Provide educational web technology content.
22. Create a responsive and professional user interface.
23. Maintain structured project documentation.
24. Demonstrate fault-tolerant application behaviour.
25. Publish the project using GitHub version control.

---

# 6. Project Scope

WebFailure Lab is designed as an educational and experimental platform.

The project focuses on:

- HTTP request and response behaviour.
- Controlled server-side failure generation.
- Artificial network delay simulation.
- Client-side timeout handling.
- Request monitoring.
- Performance measurement.
- Database persistence.
- Error analysis.
- Recovery mechanisms.
- AI-powered troubleshooting.

The project does not intentionally send failure-generating requests to external websites.

All failure simulations are performed within the application's controlled environment.

The platform is not intended to replace professional production load-testing systems or enterprise monitoring tools.

---

# 7. Existing System

Existing approaches for understanding web application failures include:

- Theoretical textbooks.
- HTTP documentation.
- Browser developer tools.
- API testing applications.
- Server monitoring utilities.
- Network debugging software.
- Online troubleshooting resources.

These approaches provide valuable information but may require users to switch between multiple tools.

### Limitations of Existing Approaches

| Limitation | Description |
|---|---|
| Fragmented tools | Multiple applications may be required |
| Limited educational guidance | Beginners may find technical tools difficult |
| Manual troubleshooting | Developers must investigate errors independently |
| Limited integration | Simulation and analytics may exist separately |
| Complex configuration | Professional tools may require advanced setup |
| Lack of contextual explanations | Status codes alone may not explain recovery strategies |

WebFailure Lab attempts to simplify the learning process by integrating these capabilities into one educational platform.

---

# 8. Proposed System

The proposed system is a full-stack application that generates controlled network and server failure scenarios.

The user selects a simulation condition through the frontend.

JavaScript sends an HTTP request to a corresponding Flask API endpoint.

The backend intentionally generates the selected response condition.

The frontend measures the actual request duration and identifies the response status.

Simulation information is saved in SQLite.

The dashboard and analytics modules retrieve stored data and generate performance visualizations.

The AI Troubleshooter provides explanations and possible solutions for failed requests.

When the external AI service is unavailable, the system automatically switches to a built-in troubleshooting knowledge base.

### Existing System vs Proposed System

| Parameter | Traditional Approach | WebFailure Lab |
|---|---|---|
| Failure simulation | Manual or separate tools | Integrated |
| HTTP status visualization | External utilities | Built-in |
| Latency measurement | Manual inspection | Automatic |
| Error explanations | Documentation search | Integrated |
| AI troubleshooting | Separate AI applications | Built-in integration |
| Historical records | Manual storage | SQLite database |
| Analytics | Separate tools | Interactive dashboard |
| Recovery demonstration | Manual implementation | Dedicated module |
| Educational guidance | Multiple resources | Learning Center |

---

# 9. Application Screenshot

## WebFailure Lab Dashboard

The following screenshot presents the actual working dashboard of the application.

![WebFailure Lab Dashboard](screenshots/dashboard.png)

The dashboard provides a centralized overview of simulation activity and application performance.

It displays:

- Total simulations.
- Successful requests.
- Failed requests.
- Average measured response time.
- Success rate.
- Response time visualization.
- HTTP status distribution.
- Recent simulation activity.

### Dashboard Observations

| Metric | Observed Value |
|---|---|
| Total Simulations | 16 |
| Successful Requests | 7 |
| Failed Requests | 9 |
| Average Response Time | 151 ms |
| Success Rate | 43.8% |

The displayed failed requests are intentionally generated as part of controlled failure simulations.

The success rate represents the outcomes of the selected experiments. It does not indicate the overall reliability or correctness of the WebFailure Lab application.

---

# 10. Key Features

## Interactive Dashboard

The dashboard displays summarized information obtained from stored simulation history.

Statistics update as new simulation results are recorded.

## Controlled Failure Simulation

The application allows users to generate different HTTP errors and network failure conditions without affecting external websites.

## Configurable Response Delay

Users can introduce artificial delays to study the effect of slow responses.

## Actual Latency Measurement

The application measures elapsed request time using browser performance measurement functionality.

## HTTP Status Visualization

Different response status codes are displayed using readable indicators.

## Request Inspector

The inspector provides detailed information about HTTP requests and responses.

## Recovery Lab

Demonstrates how applications can respond to failures using retry mechanisms, timeout handling, and fallback strategies.

## AI Troubleshooter

Provides intelligent explanations and recommendations using Google Gemini AI.

## Automatic AI Fallback

Uses built-in rules when Gemini becomes unavailable.

## Persistent Simulation History

Stores simulation records using SQLite.

## Performance Analytics

Provides charts and statistical comparisons using actual stored simulation information.

## CSV Export

Allows simulation results to be exported for further analysis.

## Learning Center

Provides educational explanations of networking and web technology concepts.

## Responsive User Interface

Provides a professional interface with dark and light theme support.

---

# 11. Technology Stack

## Frontend Technologies

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | Styling and visual design |
| JavaScript | Dynamic functionality |
| Fetch API | Asynchronous HTTP communication |
| AbortController | Request cancellation |
| Chart.js | Statistical visualization |
| Service Workers | Offline support |

## Backend Technologies

| Technology | Purpose |
|---|---|
| Python | Backend programming |
| Flask | Web application framework |
| REST APIs | Client-server communication |
| JSON | Structured information exchange |
| urllib.request | External API communication |
| Python-dotenv | Environment variable configuration |

## Database Technologies

| Technology | Purpose |
|---|---|
| SQLite | Local persistent storage |
| SQL | Database operations |

## Artificial Intelligence

| Technology | Purpose |
|---|---|
| Google Gemini API | Intelligent error analysis |
| Gemini Flash Lite | AI response generation |
| Rule-Based System | Automatic troubleshooting fallback |

## Development Tools

| Tool | Purpose |
|---|---|
| Visual Studio Code | Development environment |
| Git | Version control |
| GitHub | Repository hosting |
| Pytest | Automated testing |
| PowerShell | Command-line execution |
| Chrome | Application demonstration |

---

# 12. System Architecture

WebFailure Lab follows a modular client-server architecture.

The architecture separates user interface functionality, application processing, database management, and artificial intelligence integration.

```text
                  +-------------------+
                  |       USER        |
                  +-------------------+
                            |
                            v
                  +-------------------+
                  |    WEB BROWSER    |
                  | HTML / CSS / JS   |
                  +-------------------+
                            |
                            | HTTP Requests
                            v
                  +-------------------+
                  |   FLASK BACKEND   |
                  |     REST APIs     |
                  +-------------------+
                            |
          +-----------------+------------------+
          |                 |                  |
          v                 v                  v
 +----------------+ +---------------+ +----------------+
 |   SIMULATION   | |    SQLITE     | |       AI       |
 |     ENGINE     | |    DATABASE   | | TROUBLESHOOTER |
 +----------------+ +---------------+ +----------------+
          |                 |                  |
          v                 v          +-------+-------+
 +----------------+ +---------------+  |               |
 | HTTP Responses | |   Analytics   |  v               v
 | Error Codes    | |   History     | Gemini AI    Built-in
 | Response Delay | |   Statistics  |    API        Rules
 +----------------+ +---------------+
```

## Presentation Layer

The presentation layer contains the frontend interface.

It collects user inputs, displays simulation results, renders charts, and allows navigation between different application modules.

## Application Layer

The application layer contains Flask routes and backend processing logic.

It executes simulations, validates requests, generates responses, and coordinates database operations.

## Data Layer

The data layer stores simulation information in SQLite.

It supports historical records, statistics, filtering, and data retrieval.

## Intelligence Layer

The intelligence layer generates troubleshooting recommendations using Gemini AI or built-in rules.

---

# 13. Application Modules

## 13.1 Dashboard

The Dashboard module provides an overview of the application's simulation activity.

It retrieves stored statistics and presents them through summary cards, charts, and recent activity tables.

The dashboard enables users to understand overall experimental performance without manually inspecting every request.

## 13.2 Simulation Lab

The Simulation Lab is the primary experimental module.

Users can select a failure scenario and configure simulation parameters.

Available parameters include:

- Scenario type.
- Number of requests.
- Artificial response delay.
- Client timeout.
- Retry attempts.
- Automatic retry behaviour.

The frontend sends requests to the backend and records their outcomes.

## 13.3 Request Inspector

The Request Inspector provides detailed request-level information.

It enables users to examine:

- HTTP method.
- Requested endpoint.
- Status code.
- Request headers.
- Response headers.
- Response body.
- Measured latency.
- Retry count.
- Error information.

This module demonstrates API debugging concepts.

## 13.4 Recovery Lab

The Recovery Lab demonstrates techniques used to handle temporary failures.

Users can observe how retry mechanisms and fallback strategies improve application resilience.

## 13.5 Analytics

The Analytics module transforms stored simulation records into readable statistics and charts.

It supports performance comparison and historical failure analysis.

## 13.6 AI Troubleshooter

The AI Troubleshooter generates structured explanations for failed simulation requests.

It provides possible causes, solutions, prevention strategies, and example code.

## 13.7 History

The History module maintains previous simulation records.

It allows users to inspect and manage stored experiments.

## 13.8 Learning Center

The Learning Center explains important theoretical concepts related to web technology and application reliability.

---

# 14. Supported Failure Scenarios

| Status Code | Scenario | Description |
|---|---|---|
| 200 | Normal Connection | Successful request |
| 200 | Slow Network | Delayed successful response |
| 400 | Bad Request | Invalid client request |
| 401 | Unauthorized | Missing or invalid authentication |
| 403 | Forbidden | Access denied |
| 404 | Not Found | Requested resource unavailable |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Unexpected server-side failure |
| 503 | Service Unavailable | Temporary service interruption |
| 504 | Gateway Timeout | Upstream response timeout |
| Client Error | Request Timeout | Browser cancels delayed request |
| Network Error | Offline Connectivity | Simulated connectivity loss |
| Variable | Intermittent Failure | Controlled inconsistent responses |

These scenarios provide practical demonstrations of successful communication, client errors, server errors, and connectivity failures.

---

# 15. Application Workflow

```text
START
  |
  v
Open WebFailure Lab
  |
  v
Select Simulation Lab
  |
  v
Choose Failure Scenario
  |
  v
Configure Parameters
  |
  v
Send HTTP Request
  |
  v
Flask Processes Request
  |
  v
Generate Controlled Response
  |
  v
Measure Actual Latency
  |
  v
Determine Request Outcome
  |
  +------------------------+
  |                        |
  v                        v
Success                  Failure
  |                        |
  |                        v
  |                Troubleshooting
  |                        |
  |                Gemini or Rules
  |                        |
  +-----------+------------+
              |
              v
       Store in SQLite
              |
              v
       Update Analytics
              |
              v
              END
```

---

# 16. Frontend Implementation

The frontend is developed using HTML5, CSS3, and vanilla JavaScript.

## HTML

HTML defines the application's structure.

It creates navigation elements, forms, tables, buttons, dashboard cards, charts, and content sections.

## CSS

CSS controls the application's visual appearance.

The interface follows a modern black-and-white design with colour-coded status indicators.

CSS also supports responsive layouts for different screen sizes.

## JavaScript

JavaScript handles dynamic application functionality.

Its responsibilities include:

- Reading user inputs.
- Sending asynchronous HTTP requests.
- Processing response data.
- Updating interface elements.
- Measuring request duration.
- Handling errors.
- Displaying simulation results.
- Rendering charts.
- Managing user interactions.

## Fetch API

The Fetch API enables browser-based communication with Flask API endpoints.

It allows requests to execute asynchronously without reloading the entire webpage.

---

# 17. Backend Implementation

The backend is implemented using Python Flask.

Flask handles incoming HTTP requests and returns appropriate responses based on the selected simulation condition.

Backend responsibilities include:

- API route management.
- Request processing.
- Status code generation.
- Controlled response delays.
- Input validation.
- Database communication.
- Statistics generation.
- Troubleshooting requests.
- Data export.
- Exception handling.

The application uses separate Python modules to improve readability and maintainability.

### app.py

Contains the main Flask application, API routes, and application coordination logic.

### simulator.py

Contains failure simulation logic and controlled response generation.

### database.py

Handles SQLite database operations, simulation history, and statistical calculations.

### troubleshooter.py

Contains built-in troubleshooting rules and Gemini AI integration.

---

# 18. REST API Architecture

REST APIs provide communication between the frontend and backend.

The browser sends HTTP requests to Flask endpoints, and the backend responds with appropriate HTTP status codes and structured data.

Example endpoints include:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | Check server health |
| GET | /api/simulate/normal | Normal request simulation |
| GET | /api/simulate/slow | Delayed response simulation |
| GET | /api/simulate/server_error | Simulate HTTP 500 |
| GET | /api/simulate/not_found | Simulate HTTP 404 |
| GET | /api/simulate/unavailable | Simulate HTTP 503 |

Additional API routes support history management, analytics, simulation storage, troubleshooting, and data export.

Detailed endpoint information is available in the API documentation.

### Example Request

```http
GET /api/simulate/normal?delay=500
```

This request configures a normal successful response with an artificial delay of 500 milliseconds.

### Example Response

```json
{
  "status": 200,
  "message": "Request successful"
}
```

This JSON is an illustrative representation of a successful response. Actual response fields are defined by the application implementation.

---

# 19. Database Management

WebFailure Lab uses SQLite for persistent data storage.

SQLite is a lightweight relational database that does not require a separate database server.

Simulation records are stored locally and remain available across application restarts.

## Database Responsibilities

- Store simulation results.
- Retrieve historical records.
- Support search and filtering.
- Calculate dashboard statistics.
- Generate analytics.
- Manage record deletion.
- Support CSV export.

## Conceptual Database Attributes

| Attribute | Description |
|---|---|
| Simulation ID | Unique record identifier |
| Scenario | Selected experiment type |
| Endpoint | Requested URL |
| HTTP Status | Returned response code |
| Response Time | Measured request duration |
| Request Outcome | Success or failure |
| Retry Count | Number of retries |
| Error Type | Category of failure |
| Error Message | Failure information |
| Timestamp | Experiment execution time |

## Advantages of SQLite

- Lightweight architecture.
- No external database server.
- Simple installation.
- Easy local execution.
- Persistent data storage.
- Suitable for academic projects.

---

# 20. Network Failure Simulation

The simulation engine creates controlled response conditions within the Flask backend.

Unlike actual network disruption tools, the application intentionally generates selected conditions within its own environment.

## Normal Connection

Returns a successful HTTP response.

## Slow Network

Introduces an artificial response delay before returning a successful response.

## Internal Server Error

Returns HTTP 500 to demonstrate unexpected server-side failures.

## Service Unavailable

Returns HTTP 503 to demonstrate temporary service interruptions.

## Client Timeout

Creates a situation in which the browser stops waiting before a delayed response completes.

## Offline Simulation

Demonstrates application behaviour when network communication is unavailable or simulated as unavailable.

## Intermittent Failure

Demonstrates request outcomes that may change between successful and unsuccessful responses.

---

# 21. Response Time Measurement

One of the important features of WebFailure Lab is the distinction between configured delay and measured response time.

## Configured Delay

The artificial delay selected by the user.

## Measured Response Time

The actual elapsed time observed by the browser while executing a request.

The application uses JavaScript performance measurement functionality.

Conceptual implementation:

```javascript
const start = performance.now();

const response = await fetch(endpoint);

const end = performance.now();

const responseTime = end - start;
```

The measured time may include:

- Request transmission.
- Backend processing.
- Configured artificial delay.
- Response transmission.
- Browser processing overhead.

For this reason, measured latency may be slightly greater than the configured delay.

For example, an artificial delay of 500 milliseconds may result in a measured response time of approximately 507 milliseconds.

---

# 22. Recovery Mechanisms

Reliable web applications should respond appropriately when failures occur.

WebFailure Lab demonstrates several recovery concepts.

## Manual Retry

Allows users to repeat a failed operation manually.

## Automatic Retry

Automatically repeats appropriate requests after temporary failures.

## Exponential Backoff

Introduces increasing delays between retry attempts.

This approach helps avoid immediately repeating large numbers of failed requests.

Conceptual backoff sequence:

| Retry | Example Delay |
|---|---|
| First Retry | 300 ms |
| Second Retry | 600 ms |
| Third Retry | 1200 ms |

These values illustrate exponential backoff rather than representing measured results from every experiment.

## Request Cancellation

The application demonstrates request cancellation using AbortController.

This prevents the browser from waiting indefinitely for a response.

## Graceful Degradation

Allows the application to continue providing essential functionality when a particular service becomes unavailable.

## Error Notifications

Provides meaningful error information instead of allowing unexpected failures to remain unexplained.

---

# 23. Artificial Intelligence Integration

WebFailure Lab integrates Google Gemini AI to provide intelligent troubleshooting recommendations.

The AI Troubleshooter receives relevant information about a failed simulation.

This information may include:

- Selected scenario.
- HTTP status code.
- Error type.
- Error message.
- Response time.
- Retry count.

The backend constructs a prompt and sends it to the Gemini API.

The AI-generated response is processed into structured information.

## AI Output Components

| Component | Description |
|---|---|
| Title | Identifies the failure |
| Explanation | Describes the meaning of the error |
| Possible Causes | Lists potential reasons |
| Recommended Solutions | Suggests troubleshooting actions |
| Preventive Measures | Recommends reliability improvements |
| Example Code | Demonstrates error-handling concepts |

## AI Processing Workflow

```text
Failed Simulation
       |
       v
Extract Error Information
       |
       v
Construct AI Prompt
       |
       v
Send Request to Gemini API
       |
       v
Receive Generated Response
       |
       v
Parse Structured JSON
       |
       v
Validate Required Fields
       |
       v
Display Troubleshooting Results
```

## Example: HTTP 500

When the user selects an HTTP 500 simulation, the AI Troubleshooter can explain that the server encountered an unexpected condition.

Possible recommendations may include:

- Inspecting server logs.
- Checking backend exception handling.
- Verifying database connectivity.
- Reviewing server configuration.
- Adding automated software tests.

The recommendations assist users in understanding possible causes.

The AI does not automatically inspect or repair external server code.

---

# 24. Automatic Fallback Mechanism

External services may experience temporary unavailability.

During the development of WebFailure Lab, Gemini API requests encountered connectivity failures, HTTP errors, and response timeouts.

Instead of allowing these failures to interrupt the complete application, the system provides an automatic fallback mechanism.

## Fallback Workflow

```text
Start Troubleshooting
          |
          v
Is Gemini Configured?
          |
     +----+----+
     |         |
    YES        NO
     |         |
     v         |
Call Gemini    |
     |         |
     v         |
Successful?    |
     |         |
 +---+---+     |
 |       |     |
YES      NO    |
 |       |     |
 v       v     v
AI      Built-in Rules
Result       |
 |           |
 +-----+-----+
       |
       v
Display Explanation
```

The built-in troubleshooting system provides explanations for supported HTTP errors and network failure categories.

This ensures that the application remains functional even when an external AI service fails.

The interface identifies whether the displayed result was generated by Gemini AI or the built-in knowledge base.

This feature demonstrates fault tolerance and graceful degradation in a real application.

---

# 25. Performance Analytics

The Analytics module uses stored simulation results to generate meaningful statistics.

Important metrics include:

- Total requests.
- Successful requests.
- Failed requests.
- Average latency.
- Minimum and maximum response times.
- Success rate.
- HTTP status distribution.
- Historical request performance.

## Success Rate Calculation

```text
Success Rate =
(Successful Requests / Total Requests) × 100
```

For example:

```text
Successful Requests = 7
Total Requests = 16

Success Rate = (7 / 16) × 100

Success Rate = 43.75%

Displayed Success Rate = 43.8%
```

## Average Response Time

```text
Average Response Time =
Sum of Measured Response Times / Number of Included Requests
```

## Data Visualization

The application uses charts to help users understand simulation performance.

Visualizations include response-time trends and HTTP status distribution.

The charts are based on stored experimental information rather than randomly generated values.

---

# 26. Offline Functionality

Modern web applications should provide meaningful behaviour when network connectivity is unavailable.

WebFailure Lab demonstrates offline concepts using service workers and controlled offline simulations.

## Service Workers

A service worker is a browser-managed script that can support caching and offline behaviour.

## Offline Fallback

Cached resources can help maintain basic application accessibility when network connectivity is unavailable.

The application distinguishes between actual network problems and intentionally simulated offline conditions.

This enables students to understand the importance of offline-first application design.

---

# 27. Security Implementation

Security is an important aspect of full-stack application development.

WebFailure Lab incorporates several security-related practices.

## API Key Protection

The Gemini API key is stored in a server-side environment variable.

It is not embedded directly in frontend JavaScript.

## Environment Variables

Sensitive configuration information is stored in a local `.env` file.

## Git Ignore Configuration

The `.gitignore` file prevents sensitive local configuration files from being committed to GitHub.

## Database Security

Parameterized database queries are used to reduce SQL injection risks.

## Input Validation

User-provided simulation settings are validated by the backend.

## Controlled Simulation Environment

Failure simulations operate within the application's own API endpoints.

## Error Handling

Exceptions are handled to reduce unexpected application crashes.

## Resource Limits

Simulation delays, request counts, and retry behaviour are bounded to control resource usage.

The project is intended for educational local execution and is not presented as a fully hardened production service.

---

# 28. Project Structure

```text
WebFailureLab/
│
├── app.py
├── database.py
├── simulator.py
├── troubleshooter.py
├── requirements.txt
├── .env.example
├── .gitignore
├── README.md
│
├── screenshots/
│   └── dashboard.png
│
├── static/
│   ├── css/
│   │   └── style.css
│   │
│   └── js/
│       ├── app.js
│       ├── simulator.js
│       ├── analytics.js
│       ├── sw.js
│       │
│       └── vendor/
│           └── README.txt
│
├── templates/
│   └── index.html
│
├── tests/
│   └── test_app.py
│
└── docs/
    ├── API_DOCUMENTATION.md
    ├── ARCHITECTURE.md
    ├── DEMO_GUIDE.md
    ├── PROJECT_REPORT.md
    └── VIVA_QUESTIONS.md
```

The SQLite database and private environment configuration are generated or configured locally and are excluded from version control.

---

# 29. System Requirements

## Hardware Requirements

Recommended for local development:

- Personal computer or laptop.
- At least 4 GB RAM.
- Sufficient storage for Python dependencies and simulation records.
- Internet connection for optional Gemini AI functionality.

## Software Requirements

- Windows, Linux, or macOS.
- Python 3.
- pip package manager.
- Modern web browser.
- Visual Studio Code or another code editor.
- Git.

The application was developed and tested using Python 3.12 on Windows.

---

# 30. Installation and Setup

## Step 1: Clone the Repository

```bash
git clone https://github.com/sudhaakhil/WebFailureLab.git
```

## Step 2: Navigate to the Project

```bash
cd WebFailureLab
```

## Step 3: Install Dependencies

```bash
python -m pip install -r requirements.txt
```

## Optional: Create a Virtual Environment

```bash
python -m venv .venv
```

For Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install the dependencies after activating the environment.

---

# 31. Environment Configuration

Gemini AI integration is optional.

Create a `.env` file in the project root using `.env.example` as a template.

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Configure the following environment variables:

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-flash-lite-latest
```

A Gemini API key can be obtained through Google AI Studio:

https://aistudio.google.com/

Never publish the actual API key in the repository.

If no API key is configured, the application continues to operate using its built-in troubleshooting knowledge base.

---

# 32. Running the Application

Start the Flask application using:

```bash
python app.py
```

Open the local URL displayed in the terminal.

Alternatively, to explicitly load environment variables and run the application on port 5002, use:

```bash
python -c "from dotenv import load_dotenv; load_dotenv('.env', override=True); import app; app.app.run(port=5002)"
```

Open the application at:

http://127.0.0.1:5002

The terminal must remain active while using the application.

To stop the Flask server, press Ctrl+C.

---

# 33. Testing and Validation

Software testing ensures that application components behave according to their expected functionality.

WebFailure Lab includes automated backend tests implemented using Pytest.

## Running Tests

Open a terminal in the project directory:

```bash
python -m pytest -v
```

## Previously Recorded Test Results

| Metric | Result |
|---|---|
| Total Tests | 56 |
| Passed Tests | 56 |
| Failed Tests | 0 |
| Pass Percentage | 100% |
| Execution Time | 3.35 seconds |

The recorded test run completed successfully.

These results represent a previous verified test execution. The test suite should be rerun after subsequent modifications.

## Testing Coverage

The automated tests cover:

- Application loading.
- Static resource availability.
- Server health.
- HTTP status code validation.
- Normal response simulation.
- Slow response simulation.
- Response delay verification.
- Client-side error scenarios.
- Server-side error scenarios.
- Unknown API routes.
- Intermittent failures.
- Temporary endpoint recovery.
- Retry behaviour.
- Database persistence.
- Simulation record storage.
- Batch record storage.
- Input validation.
- JSON validation.
- History filtering.
- History searching.
- SQL injection resistance checks.
- Record deletion.
- Statistical calculations.
- Analytics calculations.
- CSV export.
- HTML reports.
- Built-in troubleshooting.
- AI service fallback.
- API key protection.

## Manual Testing

Manual testing was performed by executing simulation requests through the browser interface.

Successful HTTP responses, intentional server errors, artificial delays, simulation storage, dashboard updates, and Gemini-generated troubleshooting results were observed.

---

# 34. Experimental Results

The following results were observed during project development and demonstration.

## Experiment 1: Normal Connection

| Parameter | Result |
|---|---|
| Total Requests | 5 |
| Successful Requests | 5 |
| Failed Requests | 0 |
| HTTP Status | 200 |
| Average Measured Latency | 36 ms |
| Success Rate | 100% |

This experiment demonstrates successful frontend-backend communication.

## Experiment 2: Configurable Response Delay

| Parameter | Result |
|---|---|
| Configured Delay | 500 ms |
| Measured Latency | 507 ms |
| HTTP Status | 200 |
| Request Outcome | Successful |

The measured response time was slightly higher than the configured delay because of request-processing overhead.

## Experiment 3: Internal Server Error

| Parameter | Result |
|---|---|
| Scenario | Internal Server Error |
| Configured Delay | 500 ms |
| Measured Latency | 516 ms |
| HTTP Status | 500 |
| Request Outcome | Intentionally Failed |

This experiment demonstrates controlled server failure generation.

## Experiment 4: Gemini AI Troubleshooting

| Parameter | Result |
|---|---|
| Selected Scenario | HTTP 500 |
| AI Model | Gemini Flash Lite |
| API Configuration | Successful |
| Structured AI Response | Received |
| Browser Integration | Successfully Demonstrated |

The AI generated explanations, possible causes, solutions, and preventive measures.

## Experiment 5: External AI Failure

| Parameter | Result |
|---|---|
| AI Service Condition | Unavailable or delayed |
| Application Behaviour | Automatic fallback |
| Alternative Source | Built-in rules |
| Core Application | Continued functioning |

This experiment demonstrates graceful degradation.

## Experiment 6: Database Persistence

Simulation records were stored in SQLite and retrieved through the dashboard and history modules.

The automated persistence test also passed during the recorded test execution.

---

# 35. Technical Challenges and Solutions

Several technical challenges were encountered during development.

## Challenge 1: Controlled Failure Generation

Generating failure responses without causing the application itself to crash.

**Solution:** Implement dedicated Flask simulation endpoints that intentionally return specific HTTP status codes.

## Challenge 2: Accurate Latency Measurement

Distinguishing configured artificial delay from actual request duration.

**Solution:** Use browser performance measurement to record elapsed request time.

## Challenge 3: Request Timeout Handling

Preventing delayed requests from causing indefinite waiting.

**Solution:** Demonstrate request cancellation using AbortController.

## Challenge 4: Persistent Data Storage

Maintaining simulation records across application restarts.

**Solution:** Integrate SQLite database storage.

## Challenge 5: Gemini Model Availability

The initially configured Gemini model returned an API error indicating that the model was unavailable to the account.

**Solution:** Configure an alternative Gemini Flash Lite model and verify successful content generation.

## Challenge 6: Network Connectivity

DNS resolution failures prevented communication with the Gemini API.

**Solution:** Diagnose network connectivity and verify communication with the external API server.

## Challenge 7: External Service Unavailability

Gemini returned temporary service errors.

**Solution:** Maintain automatic rule-based fallback functionality.

## Challenge 8: AI Response Timeout

Some AI requests exceeded the original response timeout.

**Solution:** Increase the backend AI request timeout and maintain fallback behaviour.

## Challenge 9: Secure Credential Management

Preventing API keys from being exposed through frontend code or GitHub.

**Solution:** Store credentials in environment variables and exclude private configuration files from Git.

## Challenge 10: GitHub Merge Conflict

The local and remote README files produced a merge conflict.

**Solution:** Resolve the README conflict, create a merge commit, and successfully push the project to the main branch.

---

# 36. Project Innovation

WebFailure Lab differs from conventional web development projects by focusing on failure behaviour instead of only successful operations.

Traditional applications demonstrate how users can complete tasks.

WebFailure Lab demonstrates what happens when those tasks encounter technical failures.

The project's distinctive features include:

- Integrated network and server failure simulation.
- Actual HTTP request execution.
- Measured browser-observed latency.
- Structured request inspection.
- Persistent experimental records.
- Integrated performance visualization.
- AI-powered error explanations.
- Automatic AI service fallback.
- Recovery mechanism demonstrations.
- Educational web technology content.

The project demonstrates that application reliability is as important as application functionality.

---

# 37. Real-World Applications

## Web Development Education

Students can understand theoretical HTTP concepts through practical experiments.

## API Testing

Developers can study request and response behaviour.

## Software Quality Assurance

Testers can understand failure scenarios and recovery requirements.

## Software Reliability Engineering

The application introduces principles of fault tolerance, graceful degradation, and controlled retries.

## Error Handling Training

Beginners can learn how applications should respond to unexpected technical conditions.

## Performance Analysis

Users can compare response times under different configured conditions.

## Technical Demonstrations

Faculty members can use the platform to demonstrate networking and web development concepts.

---

# 38. Advantages

- Easy local installation.
- Interactive learning environment.
- No separate database server required.
- Controlled failure simulation.
- Real HTTP response handling.
- Actual latency measurement.
- Integrated request inspection.
- Persistent simulation records.
- AI-powered troubleshooting.
- Automatic fallback during AI failures.
- Professional user interface.
- Automated software testing.
- Structured documentation.
- Modular source code.
- GitHub version control.
- Suitable for academic demonstrations.

---

# 39. Limitations

Although WebFailure Lab provides useful educational functionality, it has certain limitations.

- Simulations occur within a controlled local environment.
- Artificial delays do not reproduce every characteristic of real network congestion.
- The application does not automatically diagnose external production servers.
- Gemini responses may vary between requests.
- AI-generated recommendations may require developer verification.
- External AI functionality requires network connectivity.
- SQLite is intended for lightweight local storage.
- The local Flask development server is not designed for production deployment.
- Large-scale distributed load testing is outside the project's current scope.

---

# 40. Future Enhancements

Potential future improvements include:

1. Cloud database integration.
2. Production-ready deployment.
3. User authentication.
4. Multiple user accounts.
5. Role-based access control.
6. Custom simulation scenarios.
7. Advanced traffic analysis.
8. WebSocket-based monitoring.
9. Distributed simulation environments.
10. Additional AI model integrations.
11. Enhanced troubleshooting accuracy.
12. Circuit breaker implementation.
13. Advanced caching mechanisms.
14. Custom report generation.
15. Improved offline synchronization.
16. Continuous integration testing.
17. Docker-based deployment.
18. Database backup functionality.
19. Enhanced accessibility.
20. Real-time performance monitoring.

These enhancements are proposed future capabilities and are not required for the current implementation.

---

# 41. Learning Outcomes

This project provides practical experience in the following web technology and software engineering concepts:

- HTML5.
- CSS3.
- JavaScript programming.
- Responsive web design.
- Python programming.
- Flask application development.
- REST API implementation.
- HTTP protocols.
- HTTP status codes.
- Client-server architecture.
- Asynchronous programming.
- Fetch API.
- JSON processing.
- DOM manipulation.
- Request cancellation.
- Network latency.
- Timeout handling.
- Database integration.
- SQL queries.
- Persistent storage.
- Exception handling.
- Error recovery.
- Artificial intelligence integration.
- Environment variable management.
- API credential protection.
- Performance measurement.
- Data visualization.
- Service workers.
- Offline application design.
- Automated software testing.
- Git version control.
- GitHub repository management.
- Software documentation.
- Fault tolerance.
- Graceful degradation.

---

# 42. Demonstration Guide

The following sequence can be used during an academic project demonstration.

## Step 1: Start the Application

Run the Flask backend and open the application in a browser.

## Step 2: Display Dashboard

Explain the total requests, successful requests, failed requests, latency, and charts.

## Step 3: Demonstrate Normal Connection

Execute five normal requests and observe HTTP 200 responses.

## Step 4: Demonstrate Slow Network

Configure an artificial response delay and compare it with measured latency.

## Step 5: Demonstrate Server Failure

Select HTTP 500 and observe the intentionally generated failed response.

## Step 6: Inspect the Request

Open the Request Inspector and explain the endpoint, status code, response body, and latency.

## Step 7: Demonstrate Recovery

Explain how appropriate retry and timeout mechanisms can improve application reliability.

## Step 8: Demonstrate AI Troubleshooter

Select a failed simulation and generate troubleshooting recommendations.

## Step 9: Explain Fallback

Explain how built-in rules maintain functionality when Gemini becomes unavailable.

## Step 10: Display Analytics and History

Show stored simulation records and performance visualizations.

## Step 11: Execute Automated Tests

```bash
python -m pytest -v
```

## Step 12: Present GitHub Repository

Show the source code, documentation, test files, project structure, and README.

---

# 43. Frequently Asked Questions

### Does this project require an internet connection?

The core application can operate locally. Internet connectivity is required for live Gemini AI responses and any externally loaded frontend resources.

### Is the Gemini API key compulsory?

No. The application includes a built-in troubleshooting system.

### Does this project attack or damage websites?

No. Failure scenarios are generated within the application's controlled environment.

### Why is SQLite used?

SQLite provides lightweight persistent storage without requiring a separate database server.

### Are the HTTP responses real?

The browser executes actual HTTP requests against the local Flask backend. The failure conditions are intentionally generated.

### Does the AI automatically repair errors?

No. It provides explanations and suggested solutions.

### Why does the dashboard contain failed requests?

Failed requests are intentionally generated for experimental purposes.

### Can the application run without Gemini?

Yes. The core simulation, database, analytics, and built-in troubleshooting features remain available.

### What happens when the Gemini API fails?

The application switches to built-in troubleshooting recommendations.

### Does GitHub automatically host the Flask application?

No. GitHub stores the source code. Live backend hosting requires a separate deployment environment.

---

# 44. Viva Questions and Answers

## What is WebFailure Lab?

It is a web application that simulates and analyzes network and server failures within a controlled environment.

## Why did you choose this project?

To understand how web applications behave during failures and demonstrate recovery mechanisms.

## What is HTTP?

HTTP is a communication protocol used for exchanging information between clients and servers.

## What is a REST API?

A REST API provides a structured way for applications to communicate using HTTP requests and responses.

## Why is Flask used?

Flask is a lightweight Python framework suitable for developing web applications and REST API endpoints.

## What is HTTP 200?

It indicates that an HTTP request was successfully processed.

## What is HTTP 404?

It indicates that the requested resource could not be found.

## What is HTTP 500?

It indicates that the server encountered an unexpected internal condition.

## What is HTTP 503?

It indicates that the service is temporarily unavailable.

## What is latency?

Latency refers to the time associated with communication and request-response operations.

## What is artificial delay?

It is an intentionally introduced delay used to simulate slow response conditions.

## How is response time measured?

The application measures elapsed time using JavaScript performance measurement functionality.

## What is AbortController?

AbortController allows JavaScript to cancel asynchronous operations such as fetch requests.

## What is a timeout?

A timeout occurs when an operation exceeds its configured waiting period.

## What is exponential backoff?

It is a retry strategy that increases the delay between successive retry attempts.

## What is fault tolerance?

Fault tolerance is the ability of a system to continue providing functionality when certain components fail.

## What is graceful degradation?

Graceful degradation allows an application to maintain essential functionality when some services become unavailable.

## Why is Gemini AI integrated?

Gemini provides intelligent explanations, possible causes, solutions, and preventive measures for failed requests.

## What happens when Gemini fails?

The application automatically switches to its built-in rule-based troubleshooting system.

## Where is simulation data stored?

Simulation data is stored in a local SQLite database.

## Why are environment variables used?

They allow sensitive configuration information to remain separate from public source code.

## What is Pytest?

Pytest is a Python testing framework used to execute automated software tests.

## How many tests passed?

The previously recorded automated test run contained 56 successful tests.

## What makes this project different?

It focuses on application failures, recovery, and reliability instead of only demonstrating successful application functionality.

## What are the limitations?

The application operates in a controlled environment and does not reproduce every aspect of production network failures.

---

# 45. Project Documentation

Additional documentation is available in the docs directory.

| Document | Description |
|---|---|
| PROJECT_REPORT.md | Detailed academic project report |
| ARCHITECTURE.md | System architecture explanation |
| API_DOCUMENTATION.md | REST API documentation |
| DEMO_GUIDE.md | Application demonstration instructions |
| VIVA_QUESTIONS.md | Academic viva preparation |

These documents provide additional technical and educational information.

---

# 46. Conclusion

WebFailure Lab demonstrates the importance of reliability in modern web application development.

The project combines controlled network failure simulation, real HTTP communication, response time measurement, persistent database storage, performance analytics, recovery mechanisms, and artificial intelligence.

The platform provides students and developers with a practical environment for understanding how web applications behave under unexpected conditions.

The integration of Gemini AI enhances troubleshooting capabilities by providing structured explanations, possible causes, recommended solutions, preventive measures, and example code.

The built-in fallback mechanism ensures that the application remains useful even when an external AI service becomes unavailable.

The recorded automated testing results demonstrate successful validation of the application's backend functionality.

Through this project, important web technology concepts are connected with practical software reliability principles.

WebFailure Lab highlights a fundamental principle of software engineering:

A reliable web application must not only function successfully under normal conditions but must also respond appropriately when failures occur.

---

# 47. Author

**Developed by:** Sudha Akhil

**Project Name:** WebFailure Lab

**Project Type:** Web Technology Compensatory Capstone

**Academic Domain:** Computer Science and Engineering

**Technical Domain:** Full-Stack Web Development, API Testing, Artificial Intelligence, and Software Reliability

**GitHub Repository:**

https://github.com/sudhaakhil/WebFailureLab

---

## Acknowledgements

This project utilizes open-source web development technologies, the Flask framework, Python, SQLite, JavaScript, Chart.js, and Google Gemini AI.

The project was developed for academic learning and practical exploration of web application reliability.

---

**WebFailure Lab — Understand Failures. Analyze Performance. Build Reliable Applications.**
