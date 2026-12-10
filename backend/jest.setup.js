/**
 * Jest setup file
 * Runs before all tests to configure the test environment
 */

// Set dummy Supabase credentials so the module can initialize during imports
// These are never used because the actual supabase module is mocked in tests
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'http://localhost:54321';
process.env.SUPABASE_KEY = process.env.SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-key';
process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'test-gemini-key';
