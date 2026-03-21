# AI Story Generator

A beautiful and modern web application that generates engaging Hindi cartoon scripts using the Claude AI Model. This app allows users to create unique story ideas based on chosen categories and produces complete, emotional, and dialogue-rich scripts for animation.

## Features

- **Category Selection**: Choose from various themes like Family Drama, Sibling Relationships, Devotional, and Moral Stories.
- **Dynamic Idea Generation**: Generates 100 fresh, unique story ideas for the selected category.
- **Detailed Script Generation**: Produces complete Hindi scripts with character dialogues, scene descriptions, and a narrator's moral lesson based on the desired video duration (15-30 minutes).
- **Beautiful UI**: Modern, responsive, and animated user interface using vanilla HTML, CSS, and JS with glassmorphism touches.
- **Claude Integration**: Securely connects to Anthropic's Claude API via an Express backend.

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Backend**: Node.js, Express
- **AI Model**: Claude 3 (via Anthropic API)
- **Deployment**: Configured for Vercel

## How to Run Locally

1. **Clone the repository:**
   ```bash
   git clone https://github.com/prishabh3/AI-Story-generator.git
   cd "AI Story generatyor"
   ```

2. **Install Dependencies:**
   Ensure you have Node.js installed, then run:
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env` file in the root directory and add your Anthropic API Key:
   ```env
   ANTHROPIC_API_KEY=your_claude_api_key_here
   ```
   *(You can also set this via the application's UI on the frontend, which will send it to the backend temporarily).*

4. **Start the Development Server:**
   ```bash
   npm start
   ```

5. **Open in Browser:**
   Go to `http://localhost:3000` to use the application.

## Vercel Deployment

This project includes a `vercel.json` file structured for easy deployment on [Vercel](https://vercel.com).
- The Express server acts as a Serverless Function routing `/api/*` endpoints to `server.js`.
- Make sure to add the `ANTHROPIC_API_KEY` to your Vercel Environment Variables.

---
Made with ❤️ by Rishabh for Niraj.
