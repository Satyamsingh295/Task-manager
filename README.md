# TaskMaster - Premium Kanban Task Manager

A production-ready Kanban-style task management application built for deployment on **Microsoft Azure Static Web Apps**. 

## ✨ Features

- **Kanban Board**: Drag and drop tasks between "To Do", "In Progress", and "Done".
- **Dashboard**: Real-time statistics and CSS-only bar chart distribution.
- **CRUD Operations**: Full task lifecycle management with modals.
- **Priority System**: Color-coded priorities (High, Medium, Low) with sorting.
- **Due Date Tracking**: Color-coded dates (Overdue, Due Today) with time-remaining tooltips.
- **Offline First**: All data is persisted in `localStorage`.
- **Azure AD B2C Integration**: Ready-to-use authentication placeholders.
- **Data Portability**: Export and Import task data as JSON files.
- **Responsive Design**: Optimized for Desktop, Tablet, and Mobile.
- **Animations**: Smooth transitions, glassmorphism UI, and toast notifications.

## 🚀 Deployment to Azure

### 1. Prerequisites
- An Azure Account.
- GitHub repository with this code.

### 2. Azure AD B2C Setup
1. Create an **Azure AD B2C tenant**.
2. Register a new **Web Application**.
3. Set the Redirect URI to `https://<your-site-url>/.auth/login/aad/callback`.
4. Create a **User Flow** (Sign up and sign in).
5. Copy the **Client ID** and **Client Secret**.

### 3. Static Web App Creation
1. Go to the Azure Portal and create a new **Static Web App**.
2. Link your GitHub repository.
3. In the **Build Details**:
   - **Build Preset**: `HTML/CSS/JS`
   - **App location**: `/`
   - **Output location**: `/`
4. After creation, go to **Configuration** and add:
   - `AZURE_CLIENT_ID`: Your B2C Client ID.
   - `AZURE_CLIENT_SECRET`: Your B2C Client Secret (stored as a secret).

### 4. Configure `staticwebapp.config.json`
Update the `wellKnownConfigUrl` in `staticwebapp.config.json` with your specific B2C tenant details.

## 🛠️ Local Development

1. Open `index.html` in any modern browser.
2. For testing Azure Auth locally, use the [SWA CLI](https://github.com/Azure/static-web-apps-cli):
   ```bash
   npm install -g @azure/static-web-apps-cli
   swa start .
   ```

## 📂 Project Structure

- `index.html`: Semantic structure & UI components.
- `style.css`: Design system, Glassmorphism, and Responsiveness.
- `script.js`: State management, Drag-and-Drop, and CRUD logic.
- `staticwebapp.config.json`: Azure-specific routing and auth config.

## 📝 License
MIT
