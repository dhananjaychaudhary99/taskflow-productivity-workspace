
# TaskFlow – To-Do & Productivity Workspace

TaskFlow is a responsive task management web application built using HTML, CSS, and vanilla JavaScript. It helps users organize daily tasks, manage projects, track productivity, and plan their schedules through a calendar.

## Features

### 1. Dashboard
- View an overview of tasks.
- Track pending, in-progress, and completed tasks.
- View productivity statistics.
- Access recently created tasks.
- Use the dashboard calendar.

### 2. Task Management
- Create new tasks.
- Edit existing tasks.
- Delete tasks.
- Mark tasks as completed.
- Update task status and priority.
- Set due dates and times.
- Assign tasks to projects.
- Search and filter tasks.

### 3. Project Management
- Create projects.
- Edit project details.
- Delete projects.
- Organize tasks by project.

### 4. Calendar
- View tasks by date.
- Navigate between months.
- Select a date to view its tasks.
- Identify scheduled tasks.

### 5. Productivity Insights
- Monitor task completion.
- View productivity statistics.
- Track daily progress.

### 6. Settings
- Customize application preferences.
- Change the theme.
- Manage profile settings.
- Configure available notification preferences.

## Technologies Used

- **HTML5** – Application structure.
- **CSS3** – Styling and responsive layout.
- **JavaScript (Vanilla)** – Application functionality and interactions.
- **LocalStorage** – Saving tasks, projects, and settings in the browser.

## Project Structure

```text
todo-web-app/
│
├── index.html
├── style.css
├── script.js
└── README.md
```

## Getting Started

### Prerequisites

- A modern web browser.
- A code editor such as Visual Studio Code (optional).

### Installation

1. Download or clone the project.
2. Open the project folder.
3. Make sure all four files are present.
4. Open `index.html` in your web browser.

### Run Using VS Code

1. Open the project folder in VS Code.
2. Install the Live Server extension (optional).
3. Right-click `index.html`.
4. Select **Open with Live Server**.

## Data Storage

TaskFlow uses browser LocalStorage to save application data.

The application stores:
- Tasks
- Projects
- User settings
- Locally submitted feedback

**Important:** Data is stored locally in the browser. It is not synchronized with a cloud server or shared between devices. Clearing browser data may remove saved application information.

## Browser Compatibility

TaskFlow is intended for modern browsers that support:
- HTML5
- CSS3
- JavaScript ES6+
- LocalStorage API

## Limitations

- No backend server or database is included.
- No user authentication system is implemented.
- No cloud synchronization is available.
- Data is stored separately in each browser.
- Notification preferences do not imply scheduled operating-system notifications.

## Future Improvements

- Backend integration using Java Spring Boot.
- MySQL database integration.
- User authentication and authorization.
- Cloud data synchronization.
- Real-time notifications.
- Task sharing and collaboration.

## Author

**Dhananjay Chaudhary**

B.Tech – Computer Science and Engineering

## License

This project is intended for educational and personal development purposes.