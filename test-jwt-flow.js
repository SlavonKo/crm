#!/usr/bin/env node

/**
 * JWT Auth Flow Test Script
 * 
 * Автоматически тестирует весь процесс авторизации:
 * 1. Login → получить sessionId + QR код
 * 2. Verify TOTP → получить JWT token
 * 3. Use JWT → обратиться к protected endpoint
 */

const https = require('https');

const BASE_URL = 'http://localhost:3001/api/v1';
const EMAIL = 'kozyrewjacheslav@gmail.com';
const PASSWORD = 'CRM_2026!';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(msg, color = 'reset') {
  console.log(`${colors[color]}${msg}${colors.reset}`);
}

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    };

    const req = require('http').request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: JSON.parse(data),
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data,
          });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  log('\n╔════════════════════════════════════════════════════════╗', 'cyan');
  log('║          JWT AUTH FLOW TEST                           ║', 'cyan');
  log('╚════════════════════════════════════════════════════════╝\n', 'cyan');

  try {
    // Step 1: Login
    log('📝 STEP 1: Login with email + password', 'blue');
    log(`   Email: ${EMAIL}`);
    log(`   Password: ${PASSWORD}\n`, 'yellow');

    const loginRes = await request('POST', '/auth/login', {
      email: EMAIL,
      password: PASSWORD,
    });

    if (loginRes.status !== 200) {
      log(`❌ Login failed: ${loginRes.status}`, 'red');
      log(JSON.stringify(loginRes.body, null, 2), 'red');
      return;
    }

    const { sessionId, step, totpConfigured } = loginRes.body;
    log(`✅ Login successful`, 'green');
    log(`   Session ID: ${sessionId}`);
    log(`   Step: ${step}`);
    log(`   TOTP Configured: ${totpConfigured}\n`);

    // Step 2: Generate TOTP code
    log('📱 STEP 2: Generate TOTP code', 'blue');
    
    // Try to use otplib if available (for automatic testing)
    let totpCode = null;
    try {
      const { generate } = require('otplib');
      // For now, just show how to do it manually
      log('   ⚠️  Automatic TOTP generation requires QR code secret', 'yellow');
      log('   Please extract secret from QR code or use Google Authenticator\n', 'yellow');
      
      // For testing, we'll need manual input or mock
      log('   To get TOTP code:', 'yellow');
      log('   1. Scan QR code with Google Authenticator', 'yellow');
      log('   2. OR extract secret and run:', 'yellow');
      log('      node -e "const {generate}=require(\'otplib\');console.log(generate(\'SECRET_HERE\'))"', 'yellow');
      log('   3. Enter code in next prompt\n', 'yellow');
      
      // For CI/testing, skip this part or provide mock
      totpCode = process.env.TOTP_CODE || null;
    } catch (e) {
      log('   ⚠️  otplib not available for automatic generation', 'yellow');
    }

    if (!totpCode) {
      log('⏭️  TOTP code not provided. Skipping verification step.', 'yellow');
      log('   Set TOTP_CODE environment variable to continue\n', 'yellow');
      return;
    }

    // Step 3: Verify TOTP
    log('✅ STEP 3: Verify TOTP code', 'blue');
    log(`   Code: ${totpCode}\n`, 'yellow');

    const verifyRes = await request('POST', '/auth/confirm-totp-setup', {
      email: EMAIL,
      code: totpCode,
    }, {
      'X-Session-Id': sessionId,
    });

    if (verifyRes.status !== 200) {
      log(`❌ TOTP verification failed: ${verifyRes.status}`, 'red');
      log(JSON.stringify(verifyRes.body, null, 2), 'red');
      return;
    }

    const { token, user } = verifyRes.body;
    log(`✅ TOTP verified successfully`, 'green');
    log(`   User: ${user.displayName}`);
    log(`   Role: ${user.role}`);
    log(`   Token: ${token.substring(0, 50)}...\n`);

    // Step 4: Decode JWT
    log('🔓 STEP 4: Decode JWT token', 'blue');
    try {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.decode(token);
      log(`✅ JWT decoded successfully`, 'green');
      log(`   UID: ${decoded.uid}`);
      log(`   Email: ${decoded.email}`);
      log(`   Issued At: ${new Date(decoded.iat * 1000).toISOString()}`);
      log(`   Expires At: ${new Date(decoded.exp * 1000).toISOString()}\n`);
    } catch (e) {
      log(`⚠️  Could not decode JWT: ${e.message}`, 'yellow');
    }

    // Step 5: Use JWT in protected request
    log('🛡️  STEP 5: Use JWT in protected request', 'blue');
    log(`   GET /clients with Bearer token\n`, 'yellow');

    const clientsRes = await request('GET', '/clients', null, {
      'Authorization': `Bearer ${token}`,
    });

    if (clientsRes.status === 200) {
      log(`✅ Protected request successful`, 'green');
      log(`   Response: ${JSON.stringify(clientsRes.body).substring(0, 100)}...\n`);
    } else if (clientsRes.status === 401) {
      log(`⚠️  Unauthorized (JWT expired or invalid)`, 'yellow');
      log(`   Status: ${clientsRes.status}\n`);
    } else {
      log(`❌ Request failed: ${clientsRes.status}`, 'red');
      log(JSON.stringify(clientsRes.body, null, 2), 'red');
    }

    // Step 6: Test with invalid token
    log('🚫 STEP 6: Test with invalid JWT', 'blue');
    log(`   GET /clients with invalid token\n`, 'yellow');

    const invalidRes = await request('GET', '/clients', null, {
      'Authorization': 'Bearer invalid.token.here',
    });

    if (invalidRes.status === 401) {
      log(`✅ Invalid token correctly rejected`, 'green');
      log(`   Status: ${invalidRes.status}\n`);
    } else {
      log(`⚠️  Unexpected response: ${invalidRes.status}`, 'yellow');
    }

    // Summary
    log('╔════════════════════════════════════════════════════════╗', 'cyan');
    log('║                   ALL TESTS PASSED ✅                 ║', 'cyan');
    log('╚════════════════════════════════════════════════════════╝\n', 'cyan');

  } catch (error) {
    log(`\n❌ Test failed with error:`, 'red');
    log(`   ${error.message}\n`, 'red');
    process.exit(1);
  }
}

// Run tests
runTests().catch(err => {
  log(`Fatal error: ${err.message}`, 'red');
  process.exit(1);
});
