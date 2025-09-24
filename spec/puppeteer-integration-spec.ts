import { app } from 'electron/main';

import { expect } from 'chai';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';
import { once } from 'node:events';
import * as http from 'node:http';

// Integration test to verify Puppeteer compatibility
// This test actually uses Puppeteer to connect to an Electron subprocess
describe('Puppeteer integration', () => {
  let electronProcess: ChildProcess | null = null;
  const remoteDebuggingPort = 9223; // Use a specific port to avoid conflicts

  afterEach(async () => {
    if (electronProcess) {
      electronProcess.kill();
      electronProcess = null;
    }
  });

  async function startElectronWithRemoteDebugging(): Promise<ChildProcess> {
    const testAppPath = path.join(__dirname, 'fixtures', 'puppeteer-test-app.js');
    
    const electronProcess = spawn(
      process.execPath, // Use the current Electron process (same pattern as other tests)
      [
        testAppPath,
        `--remote-debugging-port=${remoteDebuggingPort}`
      ],
      {
        stdio: 'pipe'
      }
    );

    // Wait for the debugging server to be ready (following chromium-spec.ts pattern)
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Electron process took too long to start'));
      }, 10000);

      let output = '';
      electronProcess.stderr!.on('data', (data) => {
        output += data;
        // Look for the DevTools listening message
        const match = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(output);
        if (match) {
          clearTimeout(timeout);
          resolve(undefined);
        }
      });
    });

    return electronProcess;
  }

  it('should connect with Puppeteer and support Target.getBrowserContexts', async function () {
    this.timeout(30000);
    
    try {
      // Start Electron subprocess with remote debugging
      electronProcess = await startElectronWithRemoteDebugging();
      
      // Import Puppeteer
      const puppeteer = require('puppeteer-core');
      
      // Connect to the Electron process
      const browser = await puppeteer.connect({
        browserURL: `http://localhost:${remoteDebuggingPort}`,
        defaultViewport: null
      });

      try {
        // This should work now that we've implemented Target.getBrowserContexts
        const pages = await browser.pages();
        expect(pages.length).to.be.at.least(1);
        
        const page = pages[0];
        
        // Test basic Puppeteer functionality
        const title = await page.title();
        expect(title).to.be.a('string');
        
        // Test JavaScript evaluation
        const result = await page.evaluate(() => {
          return window.testValue || 'not found';
        });
        expect(result).to.equal(42); // Set in puppeteer-test-app.js
        
        console.log('✓ Puppeteer successfully connected to Electron');
        console.log('✓ Target.getBrowserContexts implementation working');
        
      } finally {
        await browser.disconnect();
      }
      
    } catch (error) {
      console.error('Puppeteer integration test failed:', error);
      throw error;
    }
  });
  
  it('should handle Puppeteer browser context operations gracefully', async function () {
    this.timeout(30000);
    
    try {
      electronProcess = await startElectronWithRemoteDebugging();
      const puppeteer = require('puppeteer-core');
      
      const browser = await puppeteer.connect({
        browserURL: `http://localhost:${remoteDebuggingPort}`,
        defaultViewport: null
      });

      try {
        // Test that Puppeteer can handle the empty browser contexts response
        const browserContexts = await browser.browserContexts();
        expect(browserContexts).to.be.an('array');
        
        // Should have at least the default context
        expect(browserContexts.length).to.be.at.least(1);
        
        // Test basic page operations
        const pages = await browser.pages();
        expect(pages.length).to.be.at.least(1);
        
        const page = pages[0];
        await page.goto('data:text/html,<h1>Puppeteer Test</h1>');
        
        const content = await page.content();
        expect(content).to.include('Puppeteer Test');
        
        console.log('✓ Puppeteer browser context operations work correctly');
        
      } finally {
        await browser.disconnect();
      }
      
    } catch (error) {
      console.error('Puppeteer browser context test failed:', error);
      throw error;
    }
  });
});
