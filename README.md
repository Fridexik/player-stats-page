# Player Statistics Page

This project is designed to display player statistics in a table format, similar to the reference page provided. It fetches data from a JSON file and presents it in a user-friendly manner.

## Project Structure

```
player-stats-page
├── src
│   ├── index.html        # Main HTML page for displaying player statistics
│   ├── css
│   │   └── styles.css    # Styles for the HTML page
│   ├── js
│   │   └── app.js        # JavaScript for fetching data and dynamic interactions
│   └── data
│       └── players.json   # JSON file containing player statistics
└── README.md             # Project documentation
```

## Getting Started

To set up and run this project, follow these steps:

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd player-stats-page
   ```

2. **Open the project**:
   Open the `src/index.html` file in your web browser to view the player statistics.

3. **Dependencies**:
   This project does not require any external libraries or frameworks. It uses vanilla JavaScript, HTML, and CSS.

## Refreshing KGS archive links

To update duel rows with public KGS archive / SGF links, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\fetch-kgs-archives.ps1
```

This refreshes `src/data/duelsData.js` by scraping the public KGS archive pages for the nicknames found in the published league results.

## Features

- Displays player statistics in a well-structured table format.
- Fetches data dynamically from a JSON file.
- Responsive design to ensure usability across different devices.

## Future Improvements

- Add filtering and sorting options for the player statistics.
- Implement search functionality to quickly find specific players.
- Enhance the styling to improve user experience.

## License

This project is open-source and available under the MIT License.