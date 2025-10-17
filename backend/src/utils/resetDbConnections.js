#!/usr/bin/env node

/**
 * This script resets the database connections for the PizzaPenny application
 * Useful when encountering "Queue limit reached" errors or other database connection issues
 */

const mysql = require('mysql2/promise');
const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);

// Config for admin connection
const adminConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_ADMIN_USER || 'root',
  password: process.env.DB_ADMIN_PASSWORD || '',
  database: process.env.DB_NAME || 'lakylife_db'
};

// Config for application connection check
const appConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'pizzapenny_user',
  password: process.env.DB_PASSWORD || 'PizzaPennySecure!2024',
  database: process.env.DB_NAME || 'lakylife_db',
  connectionLimit: 2
};

async function resetConnections() {
  console.log('==========================================');
  console.log('PizzaPenny Database Connection Reset Tool');
  console.log('==========================================\n');
  
  console.log(`Target database: ${appConfig.database}`);
  
  try {
    // First, check current connections using the app user
    const testPool = mysql.createPool(appConfig);
    console.log('Checking current connection status...');
    
    try {
      // Try a simple query to see if we can connect
      await testPool.query('SELECT 1');
      console.log('✓ Basic connection test successful');
    } catch (err) {
      console.error('✗ Application connection test failed:', err.message);
      console.log('This confirms connection issues exist.');
    }
    
    await testPool.end();
    
    // Connect as admin to view and kill connections
    console.log('\nAttempting to connect as admin to manage connections...');
    const adminPool = mysql.createPool({...adminConfig, connectionLimit: 1});
    
    // Get list of process IDs for our database
    const [processlist] = await adminPool.query(`
      SHOW FULL PROCESSLIST
    `);
    
    const appConnections = processlist.filter(proc => 
      proc.db === appConfig.database && 
      proc.User === appConfig.user &&
      proc.Command !== 'Sleep'
    );
    
    console.log(`\nFound ${appConnections.length} active connections for ${appConfig.user}@${appConfig.database}`);
    
    // If we have processes to kill
    if (appConnections.length > 0) {
      console.log('Details of active connections:');
      appConnections.forEach(conn => {
        const info = conn.Info || 'No query info';
        console.log(`- ID: ${conn.Id} | State: ${conn.State || 'Unknown'} | Time: ${conn.Time}s | Query: ${info.substring(0, 50)}${info.length > 50 ? '...' : ''}`);
      });
      
      const pids = appConnections.map(conn => conn.Id);
      console.log(`\nKilling ${pids.length} connection(s)...`);
      
      for (const pid of pids) {
        try {
          await adminPool.query(`KILL ${pid}`);
          console.log(`✓ Killed connection ${pid}`);
        } catch (killErr) {
          console.log(`✗ Failed to kill connection ${pid}: ${killErr.message}`);
        }
      }
    } else {
      console.log('No problematic connections found that need to be killed.');
    }
    
    await adminPool.end();
    
    // Check if we need to restart the server or service
    console.log('\nRecommendation:');
    console.log('1. If you were encountering "Queue limit reached" errors, they should now be resolved.');
    console.log('2. Consider restarting the application server for a full reset:');
    console.log('   pm2 restart pizzapenny-backend');
    
    console.log('\n==========================================');
    console.log('Database connection reset complete!');
    console.log('==========================================');
    
  } catch (error) {
    console.error('\nError during connection reset:', error.message);
    console.error('Stack trace:', error.stack);
    console.log('\nManual steps to try:');
    console.log('1. Connect to MySQL and run: SHOW PROCESSLIST');
    console.log('2. Kill specific connections: KILL <connection_id>');
    console.log('3. Restart the application server: pm2 restart pizzapenny-backend');
    process.exit(1);
  }
}

// Run the reset function
resetConnections();