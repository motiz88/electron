// Simple Electron app for testing Puppeteer compatibility
const { app, BrowserWindow } = require('electron');

app.commandLine.appendSwitch('remote-debugging-port', '9222');
app.commandLine.appendSwitch('no-sandbox');

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 800,
    height: 600,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  
  win.loadURL('data:text/html,<h1>Puppeteer Test Page</h1><script>window.testValue = 42;</script>');
  
  // Keep app alive for testing
  console.log('Electron app ready for Puppeteer testing on port 9222');
});
