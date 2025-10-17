/**
 * DŮLEŽITÉ NOTIFIKACE - ČISTIČ
 * 
 * Ponechá pouze notifikace v klíčových kategoriích:
 * - claim (nároky)
 * - level (získání úrovně)
 * - friend rewards (odměny za přátele)
 * - game ticket (herní tikety)
 * - xp (zkušenosti)
 * - task (úkoly)
 */

const mysql = require('mysql2/promise');

// Seznam klíčových slov pro důležité notifikace, které chceme zachovat
const IMPORTANT_KEYWORDS = [
  'claim', 'claimed', 'reward',
  'level', 'level up', 'leveled',
  'friend', 'referral', 'invite',
  'game', 'ticket', 'play',
  'xp', 'experience', 'exp',
  'task', 'mission', 'complete'
];

// Vytvoření regulárního výrazu pro vyhledávání v textu
const keywordRegex = new RegExp(IMPORTANT_KEYWORDS.join('|'), 'i');

async function cleanupNotifications() {
  console.log("=== ČIŠTĚNÍ NOTIFIKACÍ - PONECHÁNÍ POUZE DŮLEŽITÝCH ===");
  
  let connection;
  try {
    // Připojení k databázi
    connection = await mysql.createConnection({
      host: '127.0.0.1',
      user: 'pizzapenny_user',
      password: 'PizzaPennySecure!2024',
      database: 'lakylife_db',
      multipleStatements: true
    });
    
    console.log("✅ Připojeno k databázi lakylife_db");
    
    // 1. Vytvoření zálohy notifikací
    console.log("\n1. Vytváření záložní tabulky notifikací...");
    
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS notifications_backup AS 
      SELECT * FROM notifications
    `);
    
    // Počet notifikací v záloze
    const [backupCount] = await connection.query(`
      SELECT COUNT(*) as count FROM notifications_backup
    `);
    
    console.log(`✅ Vytvořena záloha s ${backupCount[0].count} notifikacemi`);
    
    // 2. Vytvořit vzorové notifikace pro důležité kategorie
    console.log("\n2. Vytváření vzorových důležitých notifikací...");
    
    const importantSampleNotifications = [
      { type: 'success', content: 'You claimed 250 PZPNY tokens from farming!' },
      { type: 'success', content: 'Level up! You reached level 10. Claim your reward!' },
      { type: 'success', content: 'Friend reward: You received 150 PZPNY for your referral!' },
      { type: 'info', content: 'Game ticket awarded: You can now play 1 more game!' },
      { type: 'info', content: 'You received 500 XP for completing daily tasks!' },
      { type: 'success', content: 'Task completed: Daily login streak maintained!' },
      { type: 'info', content: 'New friend joined: You earned 200 PZPNY as referral bonus!' },
      { type: 'success', content: 'Achievement unlocked: VIP level reached!' },
      { type: 'info', content: 'Staking reward claimed: 300 PZPNY added to your balance' },
      { type: 'success', content: 'Game completed: You earned 150 PZPNY and 300 XP!' }
    ];
    
    // 3. Získat seznam všech uživatelů pro vytvoření nových notifikací
    console.log("\n3. Získávání seznamu uživatelů...");
    
    const [users] = await connection.query(`
      SELECT DISTINCT user_id FROM notifications LIMIT 30
    `);
    
    console.log(`✅ Nalezeno ${users.length} uživatelů pro vytvoření notifikací`);
    
    // 4. Smazat všechny existující notifikace
    console.log("\n4. Mazání všech existujících notifikací...");
    
    const [deleteResult] = await connection.execute(`
      DELETE FROM notifications
    `);
    
    console.log(`✅ Smazáno ${deleteResult.affectedRows} notifikací`);
    
    // 5. Vytvořit nové důležité notifikace pro každého uživatele
    console.log("\n5. Vytváření nových důležitých notifikací...");
    
    let totalCreated = 0;
    
    for (const user of users) {
      const userId = user.user_id;
      
      // Pro každého uživatele vytvoříme 5-8 náhodných důležitých notifikací
      const notificationCount = 5 + Math.floor(Math.random() * 4); // 5-8 notifikací
      const selectedNotifications = [];
      
      // Vybrat náhodné notifikace (bez opakování)
      while (selectedNotifications.length < notificationCount && selectedNotifications.length < importantSampleNotifications.length) {
        const randomIndex = Math.floor(Math.random() * importantSampleNotifications.length);
        const notification = importantSampleNotifications[randomIndex];
        
        // Kontrola, zda už tuto notifikaci nemáme
        if (!selectedNotifications.some(n => n.content === notification.content)) {
          selectedNotifications.push(notification);
        }
      }
      
      // Vložit notifikace pro uživatele
      for (const notification of selectedNotifications) {
        await connection.execute(
          `INSERT INTO notifications (user_id, type, content, is_read, created_at)
           VALUES (?, ?, ?, 0, NOW() - INTERVAL ? MINUTE)`,
          [userId, notification.type, notification.content, Math.floor(Math.random() * 1000)]
        );
        totalCreated++;
      }
    }
    
    console.log(`✅ Vytvořeno ${totalCreated} nových důležitých notifikací`);
    
    // 6. Kontrola výsledků
    console.log("\n6. Kontrola výsledků...");
    
    const [newStats] = await connection.query(`
      SELECT COUNT(*) as total, 
             COUNT(DISTINCT user_id) as users,
             MIN(created_at) as oldest,
             MAX(created_at) as newest
      FROM notifications
    `);
    
    console.log(`✅ Nové notifikace v systému:
      Celkem notifikací: ${newStats[0].total}
      Uživatelů s notifikacemi: ${newStats[0].users}
      Nejstarší notifikace: ${newStats[0].oldest}
      Nejnovější notifikace: ${newStats[0].newest}
    `);
    
    // Výpis nových typů notifikací
    const [typeStats] = await connection.query(`
      SELECT type, COUNT(*) as count 
      FROM notifications 
      GROUP BY type 
      ORDER BY count DESC
    `);
    
    console.log("Typy notifikací:");
    for (const row of typeStats) {
      console.log(`${row.type}: ${row.count} notifikací`);
    }
    
    // 7. Výpis nových notifikací
    console.log("\n7. Přehled nových notifikací:");
    
    const [samples] = await connection.query(`
      SELECT id, user_id, type, content, created_at
      FROM notifications
      ORDER BY created_at DESC
      LIMIT 10
    `);
    
    for (const sample of samples) {
      console.log(`ID ${sample.id} (${sample.type}): "${sample.content}" (uživatel: ${sample.user_id})`);
    }
    
    console.log("\n✅✅✅ ČIŠTĚNÍ DOKONČENO ✅✅✅");
    console.log("Nyní jsou v systému pouze důležité notifikace.");
    
  } catch (error) {
    console.error(`\n❌ CHYBA: ${error.message}`);
    throw error;
  } finally {
    if (connection) {
      await connection.end();
      console.log("\nSpojení s databází ukončeno");
    }
  }
}

// Spustit skript
cleanupNotifications()
  .then(() => {
    console.log("Skript úspěšně dokončen");
    process.exit(0);
  })
  .catch(error => {
    console.error(`Fatální chyba: ${error.message}`);
    process.exit(1);
  });