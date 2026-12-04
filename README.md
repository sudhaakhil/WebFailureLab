# WebFailure Lab

### An Interactive Web Reliability and Network Failure Simulation Platform

## Overview

WebFailure Lab is a full-stack web application designed to simulate network failures, HTTP errors, server delays and connectivity issues within a controlled environment.

The platform helps developers and students understand how web applications behave under failure conditions, analyze request performance and explore effective recovery strategies.

## Features

- **Dashboard:** Real-time simulation statistics and performance overview.
- **Simulation Lab:** Simulates HTTP errors, slow connections, request timeouts and offline conditions.
- **Request Inspector:** Displays HTTP requests, response headers, status codes and response times.
- **Recovery Lab:** Demonstrates retry mechanisms and failure recovery.
- **Performance Analytics:** Interactive charts for latency, success rates and failure distribution.
- **AI Troubleshooter:** Gemini-powered error explanations, possible causes, recommended solutions and preventive measures.
- **Automatic Fallback:** Provides built-in troubleshooting recommendations when the AI service is unavailable.
- **Simulation History:** Stores and retrieves previous simulation results using SQLite.
- **CSV Export:** Exports simulation results for further analysis.
- **Learning Center:** Explains fundamental web technology and reliability concepts.
- **Responsive Interface:** Minimalist design with dark and light modes.

## Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Frontend structure |
| CSS3 | Styling and responsive design |
| JavaScript | Interactive functionality |
| Python | Backend programming |
| Flask | Web framework and REST APIs |
| SQLite | Database management |
| Chart.js | Data visualization |
| Gemini API | AI-powered troubleshooting |
| Pytest | Automated testing |
| Service Workers | Offline support |

## Supported Failure Scenarios

| HTTP Status | Scenario |
|---|---|
| 200 | Normal Connection |
| 200 | Slow Network |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 429 | Too Many Requests |
| 500 | Internal Server Error |
| 503 | Service Unavailable |
| 504 | Gateway Timeout |

Additional scenarios include client-side timeouts, offline connectivity and intermittent failures.

## System Architecture

Browser → JavaScript Fetch API → Flask Backend → Failure Simulator → SQLite Database

The Flask backend also connects to the optional Gemini API for intelligent troubleshooting.

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/sudhaakhil/WebFailureLab.git
cd WebFailureLab
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure environment variables (Optional)

Create a `.env` file using `.env.example` as a template.

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-flash-lite-latest
```

Obtain a Gemini API key from Google AI Studio.

The application works without an API key using its built-in troubleshooting system.

### 4. Run the application

```bash
python -c "from dotenv import load_dotenv; load_dotenv('.env', override=True); import app; app.app.run(port=5002)"
```

Open the following URL in your browser:

http://127.0.0.1:5002

## Project Structure

```text
WebFailureLab/
├── app.py
├── database.py
├── simulator.py
├── troubleshooter.py
├── requirements.txt
├── .env.example
├── .gitignore
├── README.md
├── static/
├── templates/
├── tests/
└── docs/
```

## Testing

Run the automated test suite using:

```bash
python -m pytest -v
```

### Previously Verified Test Results

- Total tests: 56
- Passed: 56
- Failed: 0
- Pass rate: 100%

Testing covers HTTP responses, database persistence, input validation, analytics, API security checks, troubleshooting and failure recovery.

Live Gemini integration was also successfully demonstrated separately. Automated tests should be rerun after subsequent code changes.

## Security

- API keys are stored in environment variables.
- Database queries use parameterized statements.
- Backend input validation is implemented.
- Sensitive configuration files are excluded from version control.
- Failure simulations operate within a controlled local environment.

## Real-World Applications

- Web application testing
- Software reliability engineering
- API debugging
- Network failure analysis
- Software quality assurance
- Web technology education

## Limitations

- Network failures are simulated within the application rather than on external websites.
- Live AI troubleshooting requires internet connectivity and an available Gemini API service.
- SQLite is used for local data storage.

## Future Enhancements

- Cloud database integration
- Cloud deployment
- Advanced performance monitoring
- Additional failure scenarios
- Enhanced automated recovery mechanisms

## Conclusion

WebFailure Lab bridges the gap between theoretical web technology concepts and practical application reliability. It demonstrates how web applications can detect, analyze and recover from failures while maintaining functionality and improving user experience.

---

**Project Type:** Web Technology Compensatory Capstone

**Developed by:** Sudha Akhil

**Domain:** Full-Stack Web Development, API Testing and Software Reliability
