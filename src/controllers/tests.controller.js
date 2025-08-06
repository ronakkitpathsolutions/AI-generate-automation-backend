import Test from '../models/tests.model.js';
import Action from '../models/actions.model.js';
import { chromium, firefox, webkit } from 'playwright';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ENV } from '../configs/env.js';
import fs from 'fs';
import path from 'path';

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(ENV.GEMINI_API_KEY);

// Utility function to capture screenshot
const captureScreenshot = async (page, testId, stepName) => {
  try {
    const screenshotDir = path.join(process.cwd(), 'screenshots', testId);
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }
    
    const screenshotPath = path.join(screenshotDir, `${stepName}-${Date.now()}.png`);
    await page.screenshot({ path: screenshotPath });
    return screenshotPath;
  } catch (error) {
    console.error('Screenshot capture failed:', error);
    return null;
  }
};

// Utility function to setup comprehensive tracing
const setupTracing = async (context, testId, traceName) => {
  try {
    const tracesDir = path.join(process.cwd(), 'traces', testId);
    if (!fs.existsSync(tracesDir)) {
      fs.mkdirSync(tracesDir, { recursive: true });
    }
    
    await context.tracing.start({
      name: traceName,
      title: `${traceName} - ${testId}`,
      screenshots: true,  // Capture screenshots during tracing
      snapshots: true,   // Capture DOM snapshots and network activity
      sources: true      // Include source files for trace actions
    });
    
    console.log(`📹 Tracing started for ${traceName} in ${testId}`);
    return tracesDir;
  } catch (error) {
    console.error('Failed to start tracing:', error);
    throw error;
  }
};

// Utility function to stop tracing and save trace file
const stopTracing = async (context, tracesDir, traceName) => {
  try {
    const traceFilePath = path.join(tracesDir, `${traceName}-${Date.now()}.zip`);
    await context.tracing.stop({ path: traceFilePath });
    console.log(`📁 Trace saved to: ${traceFilePath}`);
    return traceFilePath;
  } catch (error) {
    console.error('Failed to stop tracing:', error);
    return null;
  }
};

// Enhanced action logging with detailed metadata
const logDetailedAction = async (action, page, testId) => {
  try {
    const timestamp = new Date();
    const currentUrl = page.url();
    const viewport = page.viewportSize();
    
    // Get additional context information
    const pageTitle = await page.title().catch(() => 'Unknown');
    const userAgent = await page.evaluate(() => navigator.userAgent).catch(() => 'Unknown');
    
    const detailedAction = {
      ...action,
      testId,
      timestamp,
      url: currentUrl,
      pageTitle,
      userAgent,
      viewport,
      metadata: {
        loadState: await page.evaluate(() => document.readyState).catch(() => 'unknown'),
        scrollPosition: await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY })).catch(() => ({ x: 0, y: 0 })),
        windowSize: await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight })).catch(() => ({ width: 0, height: 0 }))
      }
    };
    
    // Save to database
    const savedAction = new Action(detailedAction);
    await savedAction.save();
    console.log(`✅ Enhanced action logged: ${savedAction._id} - ${action.type} on ${action.selector || action.target}`);
    
    return savedAction;
  } catch (error) {
    console.error('Failed to log detailed action:', error);
    return null;
  }
};

// Utility function to get multiple browser instances
const getAllBrowsers = async () => {
  const browsers = [];
  const browserConfigs = [
    { name: 'chromium', launcher: chromium, displayName: 'Chrome' },
    { name: 'firefox', launcher: firefox, displayName: 'Firefox' },
    { name: 'webkit', launcher: webkit, displayName: 'Edge/Safari' }
  ];

  for (const config of browserConfigs) {
    try {
      const browser = await config.launcher.launch({ 
        headless: false,
        slowMo: 1000 // Add delay for better visibility
      });
      browsers.push({
        browser,
        name: config.name,
        displayName: config.displayName
      });
      console.log(`✅ ${config.displayName} browser launched successfully`);
    } catch (error) {
      console.error(`❌ Failed to launch ${config.displayName}:`, error.message);
      // Continue with other browsers even if one fails
    }
  }

  if (browsers.length === 0) {
    throw new Error('Failed to launch any browsers');
  }

  return browsers;
};

// Generate test cases using Gemini AI based on recorded actions
const generateTestCasesFromActions = async (url, description, recordedActions) => {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    
    // Prepare actions data for Gemini
    const actionsData = recordedActions.map(action => ({
      type: action.type,
      selector: action.selector,
      value: action.value || '',
      description: action.description,
      browser: action.browserDisplay || action.browser
    }));
    
    const prompt = `
    Based on the manually recorded user actions, generate comprehensive Playwright test cases for the following website:
    URL: ${url}
    Description: ${description}
    
    Recorded User Actions:
    ${JSON.stringify(actionsData, null, 2)}
    
    Please generate Playwright test cases that replicate these user interactions. Provide test cases in the following JSON format:
    {
      "testCases": [
        {
          "name": "Test case name",
          "description": "Detailed description",
          "playwrightCode": "// Playwright code to execute this test case\\nawait page.goto('${url}');\\n// Add your playwright actions here",
          "actions": [
            {
              "type": "navigate",
              "target": "${url}",
              "description": "Navigate to the page"
            },
            {
              "type": "click",
              "selector": "button.submit",
              "description": "Click submit button"
            },
            {
              "type": "fill",
              "selector": "input[name='email']",
              "value": "test@example.com",
              "description": "Fill email field"
            }
          ],
          "expected": "Expected result after executing these actions"
        }
      ]
    }
    
    Generate test cases that:
    1. Follow the sequence of recorded user actions
    2. Include proper Playwright syntax (page.click(), page.fill(), page.goto(), etc.)
    3. Add assertions to verify expected outcomes
    4. Group related actions into logical test scenarios
    5. Cover edge cases and error scenarios
    6. Include cross-browser compatibility considerations
    
    Provide 3-5 comprehensive test cases based on the recorded actions.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Parse JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    throw new Error('Could not parse test cases from AI response');
  } catch (error) {
    console.error('Error generating test cases from actions:', error);
    
    // Fallback: Generate basic test cases from recorded actions
    const testCases = [];
    const actionGroups = groupActionsByFlow(recordedActions);
    
    actionGroups.forEach((group, index) => {
      testCases.push({
        name: `User Flow ${index + 1}`,
        description: `Replicate recorded user actions: ${group.map(a => a.type).join(' → ')}`,
        playwrightCode: generatePlaywrightCode(group),
        actions: group.map(action => ({
          type: action.type,
          selector: action.selector,
          value: action.value,
          description: action.description
        })),
        expected: `Actions should execute successfully: ${group.map(a => a.description).join(', ')}`
      });
    });
    
    return { testCases };
  }
};

// Helper function to group actions by logical flows
const groupActionsByFlow = (actions) => {
  const groups = [];
  let currentGroup = [];
  
  actions.forEach(action => {
    currentGroup.push(action);
    
    // Start new group after navigation or submit actions
    if (action.type === 'navigate' || action.selector?.includes('submit') || action.selector?.includes('button')) {
      groups.push([...currentGroup]);
      currentGroup = [];
    }
  });
  
  // Add remaining actions
  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }
  
  return groups.filter(group => group.length > 0);
};

// Helper function to generate Playwright code from actions
const generatePlaywrightCode = (actions) => {
  let code = `// Generated Playwright test code\nawait page.goto('${actions[0]?.url || 'URL'}');\n\n`;
  
  actions.forEach(action => {
    switch (action.type) {
      case 'click':
        code += `await page.click('${action.selector}');\n`;
        break;
      case 'input':
        code += `await page.fill('${action.selector}', '${action.value || ''}');\n`;
        break;
      case 'navigate':
        code += `await page.goto('${action.value}');\n`;
        break;
      default:
        code += `// ${action.description}\n`;
    }
  });
  
  code += '\n// Add assertions here\nawait expect(page).toHaveURL(/.*/);\n';
  return code;
};

// Record manual actions using Playwright across multiple browsers with comprehensive tracing
const recordManualActions = async (browsers, url, testId) => {
  const allBrowserData = [];
  
  for (const { browser, name, displayName } of browsers) {
    console.log(`🎬 Starting comprehensive manual recording in ${displayName}...`);
    
    const context = await browser.newContext();
    const page = await context.newPage();
    const recordedActions = [];
    let tracesDir = null;
    
    try {
      // Setup comprehensive tracing
      tracesDir = await setupTracing(context, testId, `manual-${name}`);
      
      // Navigate to URL and capture initial state
      await page.goto(url);
      await captureScreenshot(page, testId, `${name}-initial-load`);
      
      // Log navigation action with detailed metadata
      await logDetailedAction({
        name: `navigate to ${url}`,
        description: `Initial navigation to ${url} in ${displayName}`,
        type: 'navigate',
        target: url,
        value: url,
        browser: name,
        browserDisplay: displayName
      }, page, testId);
      
      // Enhanced event listeners with comprehensive action tracking
      
      // 1. CLICK EVENT LISTENER with detailed element inspection
      page.on('click', async (event) => {
        try {
          const element = await page.evaluateHandle((clickEvent) => {
            return clickEvent.target;
          }, event);
          
          const elementInfo = await element.evaluate(el => {
            const rect = el.getBoundingClientRect();
            return {
              tagName: el.tagName.toLowerCase(),
              id: el.id || null,
              className: el.className || null,
              name: el.name || null,
              type: el.type || null,
              textContent: el.textContent?.trim()?.substring(0, 100) || null,
              value: el.value || null,
              href: el.href || null,
              src: el.src || null,
              placeholder: el.placeholder || null,
              title: el.title || null,
              ariaLabel: el.getAttribute('aria-label') || null,
              dataTestId: el.getAttribute('data-testid') || null,
              rect: {
                x: rect.x,
                y: rect.y,
                width: rect.width,
                height: rect.height
              },
              xpath: el.ownerDocument.evaluate('count(preceding-sibling::*)', el, null, XPathResult.NUMBER_TYPE, null).numberValue
            };
          });
          
          // Generate smart selector
          const selector = await element.evaluate(el => {
            if (el.id) return `#${el.id}`;
            if (el.getAttribute('data-testid')) return `[data-testid="${el.getAttribute('data-testid')}"]`;
            if (el.name) return `[name="${el.name}"]`;
            if (el.className && el.className.trim()) {
              const className = el.className.trim().split(' ')[0];
              return `.${className}`;
            }
            if (el.type) return `input[type="${el.type}"]`;
            if (el.href) return `a[href="${el.href}"]`;
            return el.tagName.toLowerCase();
          });
          
          const actionData = {
            name: `click on ${elementInfo.tagName}${elementInfo.id ? '#' + elementInfo.id : ''}`,
            description: `Click action on ${elementInfo.tagName} element in ${displayName}`,
            type: 'click',
            selector: selector,
            target: selector,
            browser: name,
            browserDisplay: displayName,
            elementInfo: elementInfo,
            coordinates: {
              x: elementInfo.rect.x + elementInfo.rect.width / 2,
              y: elementInfo.rect.y + elementInfo.rect.height / 2
            }
          };
          
          recordedActions.push(actionData);
          await logDetailedAction(actionData, page, testId);
          
          // Capture screenshot after click
          await captureScreenshot(page, testId, `${name}-click-${Date.now()}`);
          
        } catch (error) {
          console.error(`Error recording click action in ${displayName}:`, error);
        }
      });
      
      // 2. INPUT EVENT LISTENER with field analysis
      page.on('input', async (event) => {
        try {
          const element = await page.evaluateHandle((inputEvent) => {
            return inputEvent.target;
          }, event);
          
          const inputInfo = await element.evaluate(el => {
            const rect = el.getBoundingClientRect();
            return {
              tagName: el.tagName.toLowerCase(),
              id: el.id || null,
              className: el.className || null,
              name: el.name || null,
              type: el.type || null,
              value: el.value || null,
              placeholder: el.placeholder || null,
              maxLength: el.maxLength || null,
              pattern: el.pattern || null,
              required: el.required || false,
              disabled: el.disabled || false,
              readOnly: el.readOnly || false,
              autocomplete: el.autocomplete || null,
              rect: {
                x: rect.x,
                y: rect.y,
                width: rect.width,
                height: rect.height
              }
            };
          });
          
          const selector = await element.evaluate(el => {
            if (el.id) return `#${el.id}`;
            if (el.getAttribute('data-testid')) return `[data-testid="${el.getAttribute('data-testid')}"]`;
            if (el.name) return `[name="${el.name}"]`;
            if (el.placeholder) return `[placeholder="${el.placeholder}"]`;
            if (el.className && el.className.trim()) {
              const className = el.className.trim().split(' ')[0];
              return `.${className}`;
            }
            if (el.type) return `input[type="${el.type}"]`;
            return el.tagName.toLowerCase();
          });
          
          const actionData = {
            name: `input in ${inputInfo.name || inputInfo.id || inputInfo.type || 'field'}`,
            description: `Input action on ${inputInfo.type || 'text'} field in ${displayName}`,
            type: 'input',
            selector: selector,
            target: selector,
            value: inputInfo.value,
            browser: name,
            browserDisplay: displayName,
            inputInfo: inputInfo,
            fieldValidation: {
              required: inputInfo.required,
              pattern: inputInfo.pattern,
              maxLength: inputInfo.maxLength
            }
          };
          
          recordedActions.push(actionData);
          await logDetailedAction(actionData, page, testId);
          
        } catch (error) {
          console.error(`Error recording input action in ${displayName}:`, error);
        }
      });
      
      // 3. FORM SUBMISSION LISTENER
      page.on('framenavigated', async (frame) => {
        try {
          if (frame === page.mainFrame()) {
            const currentUrl = frame.url();
            if (currentUrl !== url) {
              const actionData = {
                name: `navigate to ${currentUrl}`,
                description: `Page navigation to ${currentUrl} in ${displayName}`,
                type: 'navigate',
                target: currentUrl,
                value: currentUrl,
                browser: name,
                browserDisplay: displayName,
                previousUrl: url,
                navigationTrigger: 'user_action'
              };
              
              recordedActions.push(actionData);
              await logDetailedAction(actionData, page, testId);
              
              // Capture screenshot after navigation
              await captureScreenshot(page, testId, `${name}-navigate-${Date.now()}`);
            }
          }
        } catch (error) {
          console.error(`Error recording navigation action in ${displayName}:`, error);
        }
      });
      
      // 4. CONSOLE LOG LISTENER for debugging
      page.on('console', async (msg) => {
        try {
          const actionData = {
            name: `console ${msg.type()}`,
            description: `Console ${msg.type()} in ${displayName}: ${msg.text()}`,
            type: 'console',
            target: 'console',
            value: msg.text(),
            browser: name,
            browserDisplay: displayName,
            consoleType: msg.type(),
            location: msg.location()
          };
          
          await logDetailedAction(actionData, page, testId);
        } catch (error) {
          console.error(`Error recording console action in ${displayName}:`, error);
        }
      });
      
      // 5. NETWORK REQUEST LISTENER for API calls
      page.on('request', async (request) => {
        try {
          if (request.resourceType() === 'xhr' || request.resourceType() === 'fetch') {
            const actionData = {
              name: `${request.method()} ${request.url()}`,
              description: `Network ${request.method()} request in ${displayName}`,
              type: 'network_request',
              target: request.url(),
              value: request.method(),
              browser: name,
              browserDisplay: displayName,
              requestDetails: {
                method: request.method(),
                url: request.url(),
                headers: request.headers(),
                resourceType: request.resourceType(),
                postData: request.postData()
              }
            };
            
            await logDetailedAction(actionData, page, testId);
          }
        } catch (error) {
          console.error(`Error recording network request in ${displayName}:`, error);
        }
      });
      
      // 6. ERROR LISTENER for page errors
      page.on('pageerror', async (error) => {
        try {
          const actionData = {
            name: `page error: ${error.message}`,
            description: `JavaScript error in ${displayName}: ${error.message}`,
            type: 'error',
            target: 'page',
            value: error.message,
            browser: name,
            browserDisplay: displayName,
            errorDetails: {
              message: error.message,
              stack: error.stack,
              name: error.name
            }
          };
          
          await logDetailedAction(actionData, page, testId);
        } catch (error) {
          console.error(`Error recording page error in ${displayName}:`, error);
        }
      });
      
      console.log(`${displayName} browser opened with comprehensive tracing. All actions and events will be recorded...`);
      
    } catch (error) {
      console.error(`Error during enhanced manual recording setup in ${displayName}:`, error);
    }
    
    // Store browser context for later cleanup
    allBrowserData.push({
      browser: name,
      displayName: displayName,
      actions: recordedActions,
      context: context,
      page: page,
      tracesDir: tracesDir
    });
  }
  
  // Wait for user to finish testing in all browsers
  console.log('🎯 All browsers opened with comprehensive tracing! Interact with any browser.');
  console.log('📊 Recording: clicks, inputs, navigation, console logs, network requests, and errors');
  console.log('💡 Close any browser window to finish recording and generate trace files.');
  
  // Wait until at least one browser is closed
  await new Promise(resolve => {
    const checkClosed = setInterval(async () => {
      let anyBrowserClosed = false;
      
      for (const browserData of allBrowserData) {
        try {
          await browserData.page.title(); // This will throw if page is closed
        } catch {
          anyBrowserClosed = true;
          break;
        }
      }
      
      if (anyBrowserClosed) {
        clearInterval(checkClosed);
        console.log('🏁 Recording session ended. Generating trace files and cleaning up...');
        resolve();
      }
    }, 1000);
  });
  
  // Stop tracing and cleanup all browser contexts
  const traceFiles = [];
  for (const browserData of allBrowserData) {
    try {
      // Stop tracing and save trace file
      if (browserData.tracesDir) {
        const traceFile = await stopTracing(browserData.context, browserData.tracesDir, `manual-${browserData.browser}`);
        if (traceFile) {
          traceFiles.push({
            browser: browserData.displayName,
            traceFile: traceFile
          });
        }
      }
      
      await browserData.context.close();
      console.log(`🔒 ${browserData.displayName} context closed and trace saved`);
    } catch (error) {
      console.error(`Error closing ${browserData.displayName} context:`, error);
    }
  }
  
  // Retrieve all saved actions from database for this test
  const savedActions = await Action.find({ testId: testId }).sort({ timestamp: 1 });
  console.log(`📊 Retrieved ${savedActions.length} comprehensive actions from database`);
  
  // Log trace files information
  console.log('📁 Generated trace files:');
  traceFiles.forEach(trace => {
    console.log(`   ${trace.browser}: ${trace.traceFile}`);
  });
  
  return {
    actions: savedActions,
    traceFiles: traceFiles,
    summary: {
      totalActions: savedActions.length,
      browsers: allBrowserData.map(b => b.displayName),
      actionTypes: [...new Set(savedActions.map(a => a.type))],
      timespan: {
        start: savedActions[0]?.timestamp,
        end: savedActions[savedActions.length - 1]?.timestamp
      }
    }
  };
};

// Execute automated test cases across multiple browsers using recorded actions with comprehensive tracing
const executeTestCases = async (browsers, url, testCases, testId) => {
  const allResults = [];
  
  for (const { browser, name, displayName } of browsers) {
    console.log(`🚀 Running automated tests with tracing in ${displayName}...`);
    
    let context = null;
    let page = null;
    let tracesDir = null;
    const browserResults = [];
    
    try {
      context = await browser.newContext();
      
      // Setup comprehensive tracing for automated tests
      tracesDir = await setupTracing(context, testId, `auto-${name}`);
      
      page = await context.newPage();
      
      // Enhanced page monitoring for automated tests
      const pageErrors = [];
      const networkRequests = [];
      const consoleMessages = [];
      
      // Monitor page errors
      page.on('pageerror', (error) => {
        pageErrors.push({
          message: error.message,
          stack: error.stack,
          timestamp: new Date()
        });
      });
      
      // Monitor network requests
      page.on('request', (request) => {
        networkRequests.push({
          url: request.url(),
          method: request.method(),
          resourceType: request.resourceType(),
          timestamp: new Date()
        });
      });
      
      // Monitor console messages
      page.on('console', (msg) => {
        consoleMessages.push({
          type: msg.type(),
          text: msg.text(),
          location: msg.location(),
          timestamp: new Date()
        });
      });
      
      for (const testCase of testCases) {
        const result = {
          name: testCase.name,
          description: testCase.description,
          actions: testCase.actions || [],
          playwrightCode: testCase.playwrightCode || '',
          expected: testCase.expected,
          status: 'pending',
          error: null,
          screenshot: null,
          traceFile: null,
          browser: name,
          browserDisplay: displayName,
          executionDetails: {
            startTime: new Date(),
            endTime: null,
            duration: null,
            pageErrors: [],
            networkRequests: [],
            consoleMessages: []
          }
        };
        
        try {
          console.log(`Executing test case in ${displayName}: ${testCase.name}`);
          
          // Start trace chunk for this specific test case
          await context.tracing.startChunk({
            title: `${testCase.name} - ${displayName}`,
            name: `test-case-${testCase.name.replace(/\s+/g, '-').toLowerCase()}`
          });
          
          // Clear monitoring arrays for this test case
          pageErrors.length = 0;
          networkRequests.length = 0;
          consoleMessages.length = 0;
          
          // Execute the test case actions with enhanced error handling
          if (testCase.actions && testCase.actions.length > 0) {
            for (const [actionIndex, action] of testCase.actions.entries()) {
              console.log(`${displayName} - Step ${actionIndex + 1}: ${action.description || action.type}`);
              
              // Take screenshot before action
              const beforeScreenshot = await captureScreenshot(page, testId, `${name}-${testCase.name.replace(/\s+/g, '-')}-step-${actionIndex + 1}-before`);
              
              // Log action execution
              await logDetailedAction({
                name: `execute ${action.type}`,
                description: `Automated execution: ${action.description || action.type}`,
                type: 'automated_action',
                target: action.selector || action.target,
                value: action.value,
                browser: name,
                browserDisplay: displayName,
                originalAction: action,
                testCase: testCase.name,
                stepNumber: actionIndex + 1
              }, page, testId);
              
              switch (action.type) {
                case 'navigate':
                  await page.goto(action.target || url, { 
                    waitUntil: 'networkidle',
                    timeout: 30000 
                  });
                  break;
                  
                case 'click':
                  try {
                    // Try primary selector first
                    await page.click(action.selector, { timeout: 10000 });
                    await page.waitForTimeout(1000); // Wait for any animations
                  } catch (clickError) {
                    // Enhanced fallback strategies
                    const fallbackSelectors = [
                      `text="${action.selector}"`,
                      `button:has-text("${action.selector}")`,
                      `a:has-text("${action.selector}")`,
                      `[data-testid="${action.selector}"]`,
                      `[aria-label="${action.selector}"]`,
                      `[title="${action.selector}"]`
                    ];
                    
                    let clicked = false;
                    for (const fallbackSelector of fallbackSelectors) {
                      try {
                        await page.click(fallbackSelector, { timeout: 5000 });
                        clicked = true;
                        console.log(`${displayName} - Used fallback selector: ${fallbackSelector}`);
                        break;
                      } catch (e) {
                        // Continue to next selector
                      }
                    }
                    
                    if (!clicked) {
                      throw new Error(`Click failed on selector: ${action.selector}. Tried multiple fallback strategies.`);
                    }
                  }
                  break;
                  
                case 'fill':
                case 'input':
                  await page.fill(action.selector, action.value || '', { timeout: 10000 });
                  // Trigger change event
                  await page.evaluate((selector) => {
                    const element = document.querySelector(selector);
                    if (element) {
                      element.dispatchEvent(new Event('change', { bubbles: true }));
                      element.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                  }, action.selector);
                  break;
                  
                case 'wait':
                  await page.waitForTimeout(action.value || 2000);
                  break;
                  
                case 'waitForSelector':
                  await page.waitForSelector(action.selector, { 
                    timeout: action.value || 10000,
                    state: 'visible'
                  });
                  break;
                  
                case 'assertion':
                  // Enhanced assertions
                  try {
                    await page.waitForSelector(action.selector, { timeout: 10000 });
                    if (action.value) {
                      const elementText = await page.textContent(action.selector);
                      if (!elementText.includes(action.value)) {
                        throw new Error(`Assertion failed: Expected "${action.value}" in element text "${elementText}"`);
                      }
                    }
                  } catch (assertionError) {
                    throw new Error(`Assertion failed: ${assertionError.message}`);
                  }
                  break;
                  
                case 'scroll':
                  await page.evaluate((selector) => {
                    const element = document.querySelector(selector);
                    if (element) {
                      element.scrollIntoView({ behavior: 'smooth' });
                    }
                  }, action.selector);
                  break;
                  
                default:
                  console.log(`${displayName} - Unknown action type: ${action.type}`);
              }
              
              // Take screenshot after action
              const afterScreenshot = await captureScreenshot(page, testId, `${name}-${testCase.name.replace(/\s+/g, '-')}-step-${actionIndex + 1}-after`);
              
              // Small delay between actions for stability
              await page.waitForTimeout(500);
            }
          } else {
            // Fallback to basic navigation if no actions provided
            await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
            await page.waitForTimeout(2000);
          }
          
          // Final verification and screenshot
          result.screenshot = await captureScreenshot(page, testId, `${name}-${testCase.name.replace(/\s+/g, '-')}-final`);
          
          // Stop trace chunk and save individual test case trace
          const testCaseTraceFile = path.join(tracesDir, `test-case-${testCase.name.replace(/\s+/g, '-')}-${Date.now()}.zip`);
          await context.tracing.stopChunk({ path: testCaseTraceFile });
          result.traceFile = testCaseTraceFile;
          
          // Record execution details
          result.executionDetails.endTime = new Date();
          result.executionDetails.duration = result.executionDetails.endTime - result.executionDetails.startTime;
          result.executionDetails.pageErrors = [...pageErrors];
          result.executionDetails.networkRequests = [...networkRequests];
          result.executionDetails.consoleMessages = [...consoleMessages];
          
          result.status = 'passed';
          console.log(`✅ ${displayName} - Test case passed: ${testCase.name}`);
          
        } catch (error) {
          console.error(`❌ ${displayName} - Test case failed: ${testCase.name}`, error.message);
          
          // Stop trace chunk even on failure
          try {
            const errorTraceFile = path.join(tracesDir, `error-${testCase.name.replace(/\s+/g, '-')}-${Date.now()}.zip`);
            await context.tracing.stopChunk({ path: errorTraceFile });
            result.traceFile = errorTraceFile;
          } catch (traceError) {
            console.error('Failed to save error trace:', traceError);
          }
          
          result.status = 'failed';
          result.error = error.message;
          result.screenshot = await captureScreenshot(page, testId, `${name}-${testCase.name.replace(/\s+/g, '-')}-error`);
          
          // Record execution details even on failure
          result.executionDetails.endTime = new Date();
          result.executionDetails.duration = result.executionDetails.endTime - result.executionDetails.startTime;
          result.executionDetails.pageErrors = [...pageErrors];
          result.executionDetails.networkRequests = [...networkRequests];
          result.executionDetails.consoleMessages = [...consoleMessages];
        }
        
        browserResults.push(result);
      }
      
    } catch (error) {
      console.error(`Error executing test cases in ${displayName}:`, error);
      // Add error result for this browser
      browserResults.push({
        name: `Browser Launch Error - ${displayName}`,
        description: `Failed to execute tests in ${displayName}`,
        actions: [],
        expected: `Tests should run in ${displayName}`,
        status: 'failed',
        error: error.message,
        screenshot: null,
        traceFile: null,
        browser: name,
        browserDisplay: displayName,
        executionDetails: {
          startTime: new Date(),
          endTime: new Date(),
          duration: 0,
          pageErrors: [],
          networkRequests: [],
          consoleMessages: []
        }
      });
    } finally {
      if (context) {
        try {
          // Stop main tracing
          if (tracesDir) {
            await stopTracing(context, tracesDir, `auto-${name}`);
          }
          await context.close();
        } catch (error) {
          console.error(`Error closing ${displayName} context:`, error);
        }
      }
    }
    
    allResults.push(...browserResults);
  }
  
  return allResults;
};

// Main test execution function
export const executeTest = async (req, res) => {
  let browsers = [];
  let test = null;
  
  try {
    const { url, description, type } = req.body;
    
    // Validate required fields
    if (!url || !description || !type) {
      return res.status(400).json({
        success: false,
        message: 'URL, description, and type are required'
      });
    }
    
    if (!['manual', 'auto'].includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'Type must be either "manual" or "auto"'
      });
    }
    
    // Create test record
    test = new Test({
      url,
      description,
      type,
      browser: 'multi-browser', // Indicate multi-browser testing
      status: 'running'
    });
    
    const savedTest = await test.save();
    console.log(`🎯 Starting ${type} test with ID: ${savedTest._id}`);
    
    // Launch all browsers
    browsers = await getAllBrowsers();
    console.log(`✅ Successfully launched ${browsers.length} browsers`);
    
    if (type === 'manual') {
      // STEP 1: Manual testing - Record user actions with comprehensive tracing and store in database
      
      // Record user actions across all browsers with enhanced tracing and save to database
      const recordingResult = await recordManualActions(browsers, url, savedTest._id.toString());
      const { actions: recordedActions, traceFiles, summary } = recordingResult;
      
      // Group actions by browser for better organization
      const actionsByBrowser = recordedActions.reduce((acc, action) => {
        const browserName = action.browserDisplay || action.browser || 'unknown';
        if (!acc[browserName]) acc[browserName] = [];
        acc[browserName].push(action);
        return acc;
      }, {});
      
      // Update test with essential data only
      savedTest.generatedActions = recordedActions.map(action => action._id);
      savedTest.screenshots = recordingResult.traceFiles?.map(t => t.traceFile) || [];
      savedTest.status = 'completed';
      await savedTest.save();
      
      res.json({
        success: true,
        message: `Manual test completed successfully with comprehensive tracing. Recorded ${recordedActions.length} actions across ${browsers.length} browsers with ${traceFiles.length} trace files generated.`,
        data: {
          test: {
            _id: savedTest._id,
            url: savedTest.url,
            description: savedTest.description,
            type: savedTest.type,
            status: savedTest.status,
            screenshots: savedTest.screenshots
          },
          recordedActions: recordedActions.length,
          actionsByBrowser: Object.keys(actionsByBrowser),
          traceFiles: traceFiles.length,
          nextStep: {
            message: "You can now run automated tests using the recorded actions",
            payload: {
              url: url,
              description: description,
              type: 'auto',
              baseTestId: savedTest._id.toString()
            }
          }
        }
      });
      
    } else {
      // STEP 2: Automated testing - Use recorded actions to generate and execute test cases
      
      // Check if baseTestId is provided to use specific test actions
      const { baseTestId } = req.body;
      let existingActions = [];
      
      if (baseTestId) {
        // Use actions from specific test
        existingActions = await Action.find({ testId: baseTestId }).sort({ timestamp: 1 });
        console.log(`📋 Using actions from specific test ID: ${baseTestId}`);
      } else {
        // Find previously recorded actions for this URL (fallback)
        existingActions = await Action.find({ url: url }).sort({ timestamp: 1 });
        console.log(`📋 Using actions from URL: ${url}`);
      }
      
      if (existingActions.length === 0) {
        return res.status(400).json({
          success: false,
          message: baseTestId 
            ? 'No actions found for the specified test ID.' 
            : 'No manual actions found for this URL. Please run manual testing first.',
          suggestion: {
            message: "Run manual testing first to record user interactions",
            payload: {
              url: url,
              description: description,
              type: 'manual'
            }
          }
        });
      }
      
      console.log(`📋 Found ${existingActions.length} recorded actions`);
      
      // Generate test cases using Gemini AI based on recorded actions
      const { testCases } = await generateTestCasesFromActions(url, description, existingActions);
      console.log(`📝 Generated ${testCases.length} test cases from recorded actions`);
      
      // Execute test cases across all browsers
      const results = await executeTestCases(browsers, url, testCases, savedTest._id.toString());
      
      // Calculate results summary
      const summary = {
        total: results.length,
        passed: results.filter(r => r.status === 'passed').length,
        failed: results.filter(r => r.status === 'failed').length,
        skipped: results.filter(r => r.status === 'skipped').length
      };
      
      // Store only essential test case data
      const essentialTestCases = results.map(result => ({
        name: result.name,
        description: result.description,
        status: result.status,
        error: result.error,
        screenshot: result.screenshot,
        browser: result.browserDisplay || result.browser
      }));
      
      // Update test with minimal essential data
      savedTest.testCases = essentialTestCases;
      savedTest.results = summary;
      savedTest.status = summary.failed > 0 ? 'failed' : 'completed';
      // Don't store generatedActions for automated tests - they come from manual tests
      await savedTest.save();
      
      res.json({
        success: true,
        message: `Automated test completed successfully. Executed ${testCases.length} test cases across ${browsers.length} browsers based on ${existingActions.length} recorded actions.`,
        data: {
          test: {
            _id: savedTest._id,
            url: savedTest.url,
            description: savedTest.description,
            type: savedTest.type,
            status: savedTest.status,
            results: summary,
            screenshots: essentialTestCases.filter(t => t.screenshot).map(t => t.screenshot)
          },
          results: summary,
          testCases: essentialTestCases,
          browsersUsed: browsers.map(b => b.displayName),
          basedOnActions: existingActions.length
        }
      });
    }
    
  } catch (error) {
    console.error('Error executing test:', error);
    
    // Update test status to failed if we have a test record
    if (test) {
      try {
        test.status = 'failed';
        test.error = error.message;
        await test.save();
      } catch (saveError) {
        console.error('Error updating test status:', saveError);
      }
    }
    
    res.status(500).json({
      success: false,
      message: 'Failed to execute test',
      error: error.message
    });
  } finally {
    // Clean up all browsers
    for (const { browser, displayName } of browsers) {
      try {
        await browser.close();
        console.log(`🔒 ${displayName} browser closed`);
      } catch (closeError) {
        console.error(`Error closing ${displayName} browser:`, closeError);
      }
    }
  }
};

// Get all tests
export const getAllTests = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      type, 
      status, 
      sortBy = 'createdAt', 
      sortOrder = 'desc' 
    } = req.query;

    // Build filter object
    const filter = {};
    if (type) filter.type = type;
    if (status) filter.status = status;

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get tests with pagination
    const tests = await Test.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit))
      .populate('generatedActions');

    // Get total count for pagination
    const total = await Test.countDocuments(filter);
    const totalPages = Math.ceil(total / parseInt(limit));

    res.json({
      success: true,
      data: tests,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: total,
        itemsPerPage: parseInt(limit),
        hasNextPage: parseInt(page) < totalPages,
        hasPrevPage: parseInt(page) > 1
      }
    });
  } catch (error) {
    console.error('Error fetching tests:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch tests',
      error: error.message
    });
  }
};

// Get test by ID
export const getTestById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const test = await Test.findById(id).populate('generatedActions');
    
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Test not found'
      });
    }

    res.json({
      success: true,
      data: test
    });
  } catch (error) {
    console.error('Error fetching test:', error);
    
    // Handle invalid ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid test ID format'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to fetch test',
      error: error.message
    });
  }
};

// Get recorded actions for a specific test ID
export const getTestActions = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Find all recorded actions for this test ID
    const actions = await Action.find({ testId: id }).sort({ timestamp: 1 });
    
    if (actions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No recorded actions found for this test ID'
      });
    }
    
    // Group actions by browser
    const actionsByBrowser = actions.reduce((acc, action) => {
      const browserName = action.browserDisplay || action.browser || 'unknown';
      if (!acc[browserName]) acc[browserName] = [];
      acc[browserName].push(action);
      return acc;
    }, {});
    
    res.json({
      success: true,
      message: `Found ${actions.length} recorded actions for test ID: ${id}`,
      data: {
        testId: id,
        totalActions: actions.length,
        actions: actions,
        actionsByBrowser: actionsByBrowser,
        summary: {
          browsers: Object.keys(actionsByBrowser),
          actionTypes: [...new Set(actions.map(a => a.type))]
        }
      }
    });
  } catch (error) {
    console.error('Error fetching test actions:', error);
    
    // Handle invalid ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid test ID format'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to fetch test actions',
      error: error.message
    });
  }
};

// Get recorded actions for a specific URL
export const getRecordedActions = async (req, res) => {
  try {
    const { url } = req.query;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        message: 'URL parameter is required'
      });
    }
    
    // Find all recorded actions for this URL
    const actions = await Action.find({ url: url }).sort({ timestamp: 1 });
    
    if (actions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No recorded actions found for this URL',
        suggestion: {
          message: "Run manual testing first to record user interactions",
          payload: {
            url: url,
            description: "Add description here",
            type: 'manual'
          }
        }
      });
    }
    
    // Group actions by browser and test
    const actionsByBrowser = actions.reduce((acc, action) => {
      const browserName = action.browserDisplay || action.browser || 'unknown';
      if (!acc[browserName]) acc[browserName] = [];
      acc[browserName].push(action);
      return acc;
    }, {});
    
    const actionsByTest = actions.reduce((acc, action) => {
      const testId = action.testId?.toString() || 'unknown';
      if (!acc[testId]) acc[testId] = [];
      acc[testId].push(action);
      return acc;
    }, {});
    
    res.json({
      success: true,
      message: `Found ${actions.length} recorded actions for URL: ${url}`,
      data: {
        url: url,
        totalActions: actions.length,
        actions: actions,
        actionsByBrowser: actionsByBrowser,
        actionsByTest: actionsByTest,
        summary: {
          browsers: Object.keys(actionsByBrowser),
          actionTypes: [...new Set(actions.map(a => a.type))],
          totalTests: Object.keys(actionsByTest).length
        }
      }
    });
  } catch (error) {
    console.error('Error fetching recorded actions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch recorded actions',
      error: error.message
    });
  }
};
export const deleteTest = async (req, res) => {
  try {
    const { id } = req.params;
    
    const test = await Test.findByIdAndDelete(id);
    
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Test not found'
      });
    }

    // Clean up screenshots
    try {
      const screenshotDir = path.join(process.cwd(), 'screenshots', id);
      if (fs.existsSync(screenshotDir)) {
        fs.rmSync(screenshotDir, { recursive: true });
      }
    } catch (error) {
      console.error('Error cleaning up screenshots:', error);
    }

    res.json({
      success: true,
      message: 'Test deleted successfully',
      data: test
    });
  } catch (error) {
    console.error('Error deleting test:', error);
    
    // Handle invalid ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid test ID format'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to delete test',
      error: error.message
    });
  }
};
