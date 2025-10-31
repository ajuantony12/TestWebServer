const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bodyParser = require('body-parser');
const multer = require('multer');
const { exec, spawn } = require('child_process');
const path = require('path');
const fs = require('fs-extra');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
            scriptSrcAttr: ["'self'", "'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
            styleSrcElem: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
            connectSrc: ["'self'", "http:", "https:"],
            imgSrc: ["'self'", "data:", "https:"],
            fontSrc: ["'self'", "https://cdnjs.cloudflare.com", "data:"],
            formAction: ["'self'"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            frameAncestors: ["'none'"],
            // Block all external resources that cause Rokt errors
            childSrc: ["'none'"],
            workerSrc: ["'none'"],
            manifestSrc: ["'none'"]
        }
    },
    crossOriginOpenerPolicy: false,
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'no-referrer' },
    // Disable Origin-Agent-Cluster header to fix cluster warnings
    originAgentCluster: false
}));

// Block problematic third-party requests
app.use((req, res, next) => {
    // Block Rokt and other advertising/tracking domains
    const blockedDomains = ['rokt.com', 'roktinternal.com', 'googletagmanager.com', 'google-analytics.com', 'doubleclick.net'];
    const userAgent = req.get('User-Agent') || '';
    const referer = req.get('Referer') || '';
    
    // Block requests to advertising domains
    if (blockedDomains.some(domain => 
        req.originalUrl.includes(domain) || 
        req.hostname.includes(domain) ||
        referer.includes(domain)
    )) {
        return res.status(403).json({ error: 'Third-party request blocked' });
    }
    
    // Block requests with advertising-related paths
    const blockedPaths = ['/ads/', '/analytics/', '/tracking/', '/rokt/'];
    if (blockedPaths.some(path => req.originalUrl.includes(path))) {
        return res.status(403).json({ error: 'Advertising content blocked' });
    }
    
    next();
});

app.use(cors({
    origin: true,
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    exposedHeaders: ['Content-Type'],
    optionsSuccessStatus: 200
}));

app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));

// Create directories if they don't exist
const scriptsDir = path.join(__dirname, 'scripts');
const logsDir = path.join(__dirname, 'logs');
const testDir = path.join(__dirname, 'test');
const RepoDir = '/home/ajuantonyjose/Repo';
const viserEndPoint = 'https://api.viser.com';

fs.ensureDirSync(scriptsDir); 

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, testDir);
    },
    filename: function (req, file, cb) {
        // Use original filename with timestamp prefix to avoid conflicts
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        cb(null, `${timestamp}-${file.originalname}`);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit
    },
    fileFilter: function (req, file, cb) {
        // Accept log files and text files
        if (file.mimetype === 'text/plain' || 
            file.originalname.endsWith('.log') || 
            file.originalname.endsWith('.txt')) {
            cb(null, true);
        } else {
            cb(new Error('Only log files (.log) and text files (.txt) are allowed'));
        }
    }
});

// Helper function to execute scripts
function executeScript(scriptPath, args = [], options = {}) {
    return new Promise((resolve, reject) => {
        const timestamp = new Date().toISOString();
        const logFile = path.join(logsDir, `execution-${timestamp.replace(/[:.]/g, '-')}.log`);
        
        console.log(`[${timestamp}] Executing: ${scriptPath} ${args.join(' ')}`);
        
        const child = spawn(scriptPath, args, {
            cwd: options.workingDir || process.cwd(),
            stdio: ['pipe', 'pipe', 'pipe']
        });

        let stdout = '';
        let stderr = '';

        child.stdout.on('data', (data) => {
            const output = data.toString();
            stdout += output;
            console.log(`[STDOUT] ${output.trim()}`);
        });

        child.stderr.on('data', (data) => {
            const output = data.toString();
            stderr += output;
            console.error(`[STDERR] ${output.trim()}`);
        });

        child.on('close', (code) => {
            const result = {
                exitCode: code,
                stdout: stdout,
                stderr: stderr,
                timestamp: timestamp,
                logFile: logFile
            };

            // Save execution log
            fs.writeFileSync(logFile, JSON.stringify(result, null, 2));

            if (code === 0) {
                resolve(result);
            } else {
                reject(result);
            }
        });

        child.on('error', (error) => {
            reject({
                error: error.message,
                timestamp: timestamp
            });
        });
    });
}

// Helper function to execute internal workflow actions
async function executeInternalWorkflow(actionType, payload, delay = 2000) {
    return new Promise((resolve, reject) => {
        setTimeout(async () => {
            try {
                console.log(`🔗 Executing internal workflow: ${actionType}`);
                console.log(`📦 Payload:`, JSON.stringify(payload, null, 2));
                
                let result;
                
                if (actionType === 'patcher') {
                    // Execute patcher workflow directly
                    const {repo = 'viser-auto-tune', branch = 'main', config = '5'} = payload;
                    const RepoPath = path.join(RepoDir, repo);
                    const scriptPath = path.join(scriptsDir, 'patcher.sh');
                    const workspaceDir = path.join(__dirname, '..');
                    const args = [RepoPath, branch, config];
                    
                    result = await executeScript(scriptPath, args, {
                        workingDir: workspaceDir
                    });
                    
                } else if (actionType === 'build') {
                    // Execute build workflow directly
                    const {repo = 'viser-auto-tune', branch = 'main', recfgReq = 'true', config = '5'} = payload;
                    const RepoPath = path.join(RepoDir, repo);
                    const scriptPath = path.join(scriptsDir, 'build.sh');
                    const workspaceDir = path.join(__dirname, '..');
                    const args = [RepoPath, branch, recfgReq, config, viserEndPoint];
                    
                    result = await executeScript(scriptPath, args, {
                        workingDir: workspaceDir
                    });
                }
                
                console.log(`✅ Internal workflow ${actionType} completed successfully`);
                resolve(result);
                
            } catch (error) {
                console.error(`❌ Internal workflow ${actionType} failed:`, error.message);
                reject(error);
            }
        }, delay);
    });
}

// Add security headers for all static files
app.use(express.static(path.join(__dirname, 'public'), {
    setHeaders: (res, path) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('X-XSS-Protection', '1; mode=block');
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        if (path.endsWith('.html')) {
            res.setHeader('Content-Security-Policy', 
                "default-src 'self'; " +
                "script-src 'self' 'unsafe-inline'; " +
                "style-src 'self' 'unsafe-inline'; " +
                "img-src 'self' data:; " +
                "connect-src 'self'; " +
                "font-src 'self'; " +
                "object-src 'none'; " +
                "media-src 'none'; " +
                "child-src 'none';"
            );
        }
    }
}));

// Favicon route to prevent 404 errors (handle both HTTP and HTTPS requests)
app.get('/favicon.ico', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.status(204).send();
});

// Block all Rokt and advertising requests
app.use('*', (req, res, next) => {
    const blockedPatterns = [
        /rokt/i,
        /ads?[\/\?]/i,
        /analytics?[\/\?]/i,
        /tracking?[\/\?]/i,
        /gtag/i,
        /googletagmanager/i
    ];
    
    if (blockedPatterns.some(pattern => pattern.test(req.originalUrl))) {
        return res.status(403).json({ error: 'Content blocked by security policy' });
    }
    
    next();
});

// Block any remaining Rokt or advertising requests
app.use('*', (req, res, next) => {
    if (req.originalUrl.includes('rokt') || req.originalUrl.includes('ads')) {
        return res.status(403).json({ error: 'Blocked advertising content' });
    }
    next();
});

// Routes

// Health check - both / and /status
app.get(['/', '/status'], (req, res) => {
    res.json({
        status: 'OK',
        message: 'Viser Autotune Web Server is running',
        timestamp: new Date().toISOString(),
        autoTuneStage: getAutoTuneStage(),
        autoTuneStatus: getAutoTuneStatus(),
        autoTuneCounter: getAutoTuneCounter(),
        environment: {
            nodeEnv: process.env.NODE_ENV || 'development',
            port: PORT,
            repoDir: RepoDir,
            viserEndPoint: viserEndPoint
        },
        endpoints: {
            'GET /': 'This health check',
            'POST /execute': 'Execute a script',
            'POST /workflow/build': 'Execute build workflow',
            'POST /workflow/test': 'Execute test workflow (supports file upload)',
            'GET /logs': 'Get execution logs',
            'GET /logs/:filename': 'Get specific log file content',
            'DELETE /logs': 'Clear all log files',
            'DELETE /logs/:filename': 'Delete specific log file',
            'GET /test-files': 'Get uploaded test files',
            'GET /test-files/:filename': 'Get specific test file content',
            'DELETE /test-files': 'Clear all test files',
            'DELETE /test-files/:filename': 'Delete specific test file'
        }
    });
});


// Build workflow endpoint
app.post('/workflow/build', async (req, res) => {
    try {
        const {repo = 'viser-auto-tune', branch = 'main', recfgReq = 'true', config = '5' } = req.body;
        
        const RepoPath = path.join(RepoDir, repo);
        const scriptPath = path.join(scriptsDir, 'build.sh');
        const workspaceDir = path.join(__dirname, '..');
        
        let args = [RepoPath, branch, recfgReq, config, viserEndPoint];

        const result = await executeScript(scriptPath, args, {
            workingDir: workspaceDir
        });

        res.json({
            success: true,
            message: 'Build completed successfully',
            result: result
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Build failed',
            details: error
        });
    }
});

// Build workflow endpoint
app.post('/workflow/patcher', async (req, res) => {
    try {
        const {repo = 'viser-auto-tune', branch = 'main', config = '5' } = req.body;

        const RepoPath = path.join(RepoDir, repo);
        const scriptPath = path.join(scriptsDir, 'patcher.sh');
        const workspaceDir = path.join(__dirname, '..');

        let args = [RepoPath, branch, config];

        const result = await executeScript(scriptPath, args, {
            workingDir: workspaceDir
        });

        res.json({
            success: true,
            message: 'patch completed successfully',
            result: result
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'patching failed',
            details: error
        });
    }
});

// Test workflow endpoint
app.post('/workflow/test', upload.single('logfile'), async (req, res) => {
    try {
        const {
            repo = 'viser-auto-tune',  
            branch = 'main',
            currentCfg = '1',
            expected = '4000',
        } = req.body;

        // Determine logfile path - either uploaded file or default
        let logfilePath = 'test.log'; // default
        if (req.file) {
            logfilePath = req.file.path; // use uploaded file path
            console.log(`📁 Using uploaded log file: ${req.file.filename}`);
        } else {
            console.log(`📁 Using default log file: ${logfilePath}`);
        }

        const RepoPath = path.join(RepoDir, repo);
        const scriptPath = path.join(scriptsDir, 'testResults.py');
        const workspaceDir = path.join(__dirname, '..');
        const args = [RepoPath, repo, branch, logfilePath, currentCfg, expected];

        const result = await executeScript('python3', [scriptPath, ...args], {
            workingDir: workspaceDir
        });

        // Parse output for next action
        let nextAction = null;
        try {
            const stdout = result.stdout;
            const startMarker = '=== NEXT_ACTION_START ===';
            const endMarker = '=== NEXT_ACTION_END ===';
            
            const startIndex = stdout.indexOf(startMarker);
            const endIndex = stdout.indexOf(endMarker);
            
            if (startIndex !== -1 && endIndex !== -1) {
                const actionJson = stdout.substring(startIndex + startMarker.length, endIndex).trim();
                nextAction = JSON.parse(actionJson);
                console.log('📋 Parsed next action:', nextAction);
            }
        } catch (parseError) {
            console.log('ℹ️  No next action found in output');
        }

        // Trigger next action if specified
        if (nextAction && nextAction.next_action) {
            try {
                console.log(`🔗 Triggering next action: ${nextAction.next_action}`);
                
                // Execute the next workflow internally (don't wait for completion)
                executeInternalWorkflow(nextAction.next_action, nextAction.payload, 2000)
                    .then((workflowResult) => {
                        console.log(`✅ Next action ${nextAction.next_action} completed successfully`);
                        console.log(`📄 Workflow result:`, workflowResult ? 'Success' : 'No result');
                    })
                    .catch(error => {
                        console.error(`❌ Next action ${nextAction.next_action} failed:`, error.message || error);
                    });
                    
            } catch (actionError) {
                console.error('❌ Error triggering next action:', actionError);
            }
        }

        res.json({
            success: true,
            message: 'Test workflow completed',
            uploadedFile: req.file ? {
                originalName: req.file.originalname,
                filename: req.file.filename,
                size: req.file.size,
                path: req.file.path
            } : null,
            nextAction: nextAction ? nextAction.next_action : null,
            result: result
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Test workflow failed',
            details: error
        });
    }
});

// Get execution logs
app.get('/logs', (req, res) => {
    try {
        const logs = fs.readdirSync(logsDir)
            .filter(file => file.endsWith('.log'))
            .map(file => {
                const filePath = path.join(logsDir, file);
                const stats = fs.statSync(filePath);
                return {
                    filename: file,
                    path: filePath,
                    size: stats.size,
                    created: stats.birthtime,
                    modified: stats.mtime
                };
            })
            .sort((a, b) => b.created - a.created);

        res.json({
            success: true,
            logs: logs
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get specific log content
app.get('/logs/:filename', (req, res) => {
    try {
        const logPath = path.join(logsDir, req.params.filename);
        
        if (!fs.existsSync(logPath)) {
            return res.status(404).json({
                error: 'Log file not found'
            });
        }

        const content = fs.readFileSync(logPath, 'utf8');
        
        res.json({
            success: true,
            filename: req.params.filename,
            content: content
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get uploaded test files
app.get('/test-files', (req, res) => {
    try {
        const testFiles = fs.readdirSync(testDir)
            .filter(file => file.endsWith('.log') || file.endsWith('.txt'))
            .map(file => {
                const filePath = path.join(testDir, file);
                const stats = fs.statSync(filePath);
                return {
                    filename: file,
                    path: filePath,
                    size: stats.size,
                    created: stats.birthtime,
                    modified: stats.mtime
                };
            })
            .sort((a, b) => b.created - a.created);

        res.json({
            success: true,
            testFiles: testFiles,
            directory: testDir
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get specific test file content
app.get('/test-files/:filename', (req, res) => {
    try {
        const testFilePath = path.join(testDir, req.params.filename);
        
        if (!fs.existsSync(testFilePath)) {
            return res.status(404).json({
                error: 'Test file not found'
            });
        }

        const content = fs.readFileSync(testFilePath, 'utf8');
        
        res.json({
            success: true,
            filename: req.params.filename,
            content: content
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Clear all log files
app.delete('/logs', (req, res) => {
    try {
        const logFiles = fs.readdirSync(logsDir)
            .filter(file => file.endsWith('.log'));

        let deletedCount = 0;
        let errors = [];

        logFiles.forEach(file => {
            try {
                const filePath = path.join(logsDir, file);
                fs.unlinkSync(filePath);
                deletedCount++;
                console.log(`🗑️ Deleted log file: ${file}`);
            } catch (error) {
                errors.push({ file, error: error.message });
                console.error(`❌ Failed to delete log file ${file}:`, error.message);
            }
        });

        res.json({
            success: true,
            message: `Cleared ${deletedCount} log file(s)`,
            deletedCount: deletedCount,
            totalFiles: logFiles.length,
            errors: errors.length > 0 ? errors : null
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to clear log files',
            details: error.message
        });
    }
});

// Clear all test files
app.delete('/test-files', (req, res) => {
    try {
        const testFiles = fs.readdirSync(testDir)
            .filter(file => file.endsWith('.log') || file.endsWith('.txt'));

        let deletedCount = 0;
        let errors = [];

        testFiles.forEach(file => {
            try {
                const filePath = path.join(testDir, file);
                fs.unlinkSync(filePath);
                deletedCount++;
                console.log(`🗑️ Deleted test file: ${file}`);
            } catch (error) {
                errors.push({ file, error: error.message });
                console.error(`❌ Failed to delete test file ${file}:`, error.message);
            }
        });

        res.json({
            success: true,
            message: `Cleared ${deletedCount} test file(s)`,
            deletedCount: deletedCount,
            totalFiles: testFiles.length,
            errors: errors.length > 0 ? errors : null
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to clear test files',
            details: error.message
        });
    }
});

// Delete specific log file
app.delete('/logs/:filename', (req, res) => {
    try {
        const filename = req.params.filename;
        const logPath = path.join(logsDir, filename);
        
        if (!fs.existsSync(logPath)) {
            return res.status(404).json({
                success: false,
                error: 'Log file not found'
            });
        }

        fs.unlinkSync(logPath);
        console.log(`🗑️ Deleted log file: ${filename}`);

        res.json({
            success: true,
            message: `Deleted log file: ${filename}`
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to delete log file',
            details: error.message
        });
    }
});

// Delete specific test file
app.delete('/test-files/:filename', (req, res) => {
    try {
        const filename = req.params.filename;
        const testFilePath = path.join(testDir, filename);
        
        if (!fs.existsSync(testFilePath)) {
            return res.status(404).json({
                success: false,
                error: 'Test file not found'
            });
        }

        fs.unlinkSync(testFilePath);
        console.log(`🗑️ Deleted test file: ${filename}`);

        res.json({
            success: true,
            message: `Deleted test file: ${filename}`
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Failed to delete test file',
            details: error.message
        });
    }
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('Unhandled error:', error);
    res.status(500).json({
        success: false,
        error: 'Internal server error',
        details: error.message
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Endpoint not found',
        available: [
            'GET /',
            'POST /execute',
            'POST /workflow/build',
            'POST /workflow/test (supports file upload)',
            'GET /logs',
            'GET /logs/:filename',
            'DELETE /logs',
            'DELETE /logs/:filename',
            'GET /test-files',
            'GET /test-files/:filename',
            'DELETE /test-files',
            'DELETE /test-files/:filename'
        ]
    });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Viser Autotune Web Server running on port ${PORT}`);
    console.log(` Scripts directory: ${scriptsDir}`);
    console.log(`📋 Logs directory: ${logsDir}`);
    console.log(`🌐 Local access: http://localhost:${PORT}`);
    console.log(`🌍 External access: http://[YOUR_SERVER_IP]:${PORT}`);
    console.log(`💡 Use the web interface to connect from external machines`);
});

module.exports = app;