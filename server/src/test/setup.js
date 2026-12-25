// Runs before every test file so tests always talk to the separate test database.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const mainDatabaseUrl = process.env.DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL is missing. Add it to server/.env before running tests.'
  );
}

// Keep tests from ever wiping or changing the real app database by mistake.
if (mainDatabaseUrl && testDatabaseUrl === mainDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL must be different from DATABASE_URL to protect your real data.'
  );
}

// Save the original URL in a test-only flag so tests can verify the switch happened.
process.env.MAIN_DATABASE_URL_BEFORE_TEST = mainDatabaseUrl || '';
process.env.DATABASE_URL = testDatabaseUrl;
process.env.NODE_ENV = 'test';
