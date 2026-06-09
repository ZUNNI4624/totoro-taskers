# Totoro Taskers – Smart Service Booking System

A fully functional, single-page web application for booking home services across Pakistani cities. Built with vanilla HTML, CSS, and JavaScript – no backend required.

## Features

- Fetch city/service/provider data from `data.json`
- Dynamic dropdowns (city → service → providers)
- Real-time provider search and availability counter
- Asynchronous booking with **Promise chaining** and **async/await**
- Random failure simulation (30% chance)
- Persistent booking history with **localStorage**
- Per-booking cancel with confirmation
- Multi-step live service tracker (starts 1 hour before service)
- Star-rating feedback modal
- Dark/Light mode toggle (persisted)
- Fully responsive, Studio Ghibli inspired design

## How to run

1. Clone the repository:  
   `git clone https://github.com/your-username/totoro-taskers.git`
2. Serve the files using **Live Server** (VS Code) or any local HTTP server:  
   `python -m http.server 8000`
3. Open `http://localhost:8000`

**Do not open `index.html` directly via file:// – fetch will fail.**

## Technologies

- HTML5, CSS3 (CSS variables, flex/grid, animations)
- JavaScript (ES6+: Fetch API, Promises, async/await, DOM manipulation)
- localStorage for persistence
- Google Fonts, Font Awesome 6

## Assignment context

Submitted for **CS-343: Web Technologies** (Spring 2026) – NUST SEECS.
