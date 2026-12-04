
import 'dotenv/config';
import db from './config/database.js';

async function testConnection() {
  try {
    await db.$connect();

    const result = await db.$queryRaw`SELECT NOW() AS current_time`;

    console.log('Database berhasil terhubung!');
    console.log(result);
  } catch (error) {
    console.error('Koneksi database gagal:', error);
  } finally {
    await db.$disconnect();
  }
}

testConnection();
