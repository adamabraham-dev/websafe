/**
 * Tests for authentication routes
 * Ensures registration and login work correctly with Supabase Auth
 */

// Mock BEFORE importing modules that depend on it
jest.mock('../src/db/supabase');

const { registerRoute, loginRoute } = require('../src/routes/auth');
const supabase = require('../src/db/supabase');

describe('Authentication Routes', () => {
  let req, res;

  beforeEach(() => {
    req = {
      body: {}
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };
    jest.clearAllMocks();
  });

  describe('Register Route', () => {
    // 1. Test successful registration
    test('should successfully register a new user with valid credentials', async () => {
      req.body = {
        email: 'newuser@example.com',
        password: 'SecurePassword123!'
      };

      supabase.auth.signUp.mockResolvedValue({
        data: {
          user: {
            id: 'user-123',
            email: 'newuser@example.com'
          }
        },
        error: null
      });

      await registerRoute(req, res);

      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: 'newuser@example.com',
        password: 'SecurePassword123!'
      });

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        user: {
          id: 'user-123',
          email: 'newuser@example.com'
        }
      });
    });

    // 2. Test missing email
    test('should return 400 error when email is missing', async () => {
      req.body = {
        password: 'SecurePassword123!'
      };

      await registerRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Email and password are required'
      });
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });

    // 3. Test missing password
    test('should return 400 error when password is missing', async () => {
      req.body = {
        email: 'user@example.com'
      };

      await registerRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Email and password are required'
      });
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });

    // 4. Test both email and password missing
    test('should return 400 error when both email and password are missing', async () => {
      req.body = {};

      await registerRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Email and password are required'
      });
    });

    // 5. Test email already exists
    test('should return 400 error when email already exists', async () => {
      req.body = {
        email: 'existing@example.com',
        password: 'NewPassword123!'
      };

      supabase.auth.signUp.mockResolvedValue({
        data: null,
        error: {
          message: 'User already registered'
        }
      });

      await registerRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'User already registered'
      });
    });

    // 6. Test invalid email format
    test('should return 400 error for invalid email format', async () => {
      req.body = {
        email: 'not-an-email',
        password: 'ValidPassword123!'
      };

      supabase.auth.signUp.mockResolvedValue({
        data: null,
        error: {
          message: 'Invalid email format'
        }
      });

      await registerRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Invalid email format'
      });
    });

    // 7. Test weak password
    test('should return 400 error for weak password', async () => {
      req.body = {
        email: 'user@example.com',
        password: '123'
      };

      supabase.auth.signUp.mockResolvedValue({
        data: null,
        error: {
          message: 'Password is too weak'
        }
      });

      await registerRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Password is too weak'
      });
    });

    // 8. Test server error during registration
    test('should handle server errors during registration', async () => {
      req.body = {
        email: 'user@example.com',
        password: 'ValidPassword123!'
      };

      supabase.auth.signUp.mockResolvedValue({
        data: null,
        error: {
          message: 'Internal server error'
        }
      });

      await registerRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Internal server error'
      });
    });
  });

  describe('Login Route', () => {
    // 1. Test successful login
    test('should successfully login with valid credentials', async () => {
      req.body = {
        email: 'user@example.com',
        password: 'CorrectPassword123!'
      };

      supabase.auth.signInWithPassword.mockResolvedValue({
        data: {
          session: {
            access_token: 'eyJhbGc...',
            refresh_token: 'refresh_token_123',
            expires_in: 3600
          },
          user: {
            id: 'user-123',
            email: 'user@example.com'
          }
        },
        error: null
      });

      await loginRoute(req, res);

      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'user@example.com',
        password: 'CorrectPassword123!'
      });

      expect(res.json).toHaveBeenCalled();
      const response = res.json.mock.calls[0][0];
      expect(response.session).toBeDefined();
      expect(response.session.access_token).toBeDefined();
      expect(response.user.email).toBe('user@example.com');
    });

    // 2. Test missing email
    test('should return 400 error when email is missing', async () => {
      req.body = {
        password: 'SomePassword123!'
      };

      await loginRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Email and password are required'
      });
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    // 3. Test missing password
    test('should return 400 error when password is missing', async () => {
      req.body = {
        email: 'user@example.com'
      };

      await loginRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Email and password are required'
      });
      expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
    });

    // 4. Test wrong password
    test('should return 401 error when password is incorrect', async () => {
      req.body = {
        email: 'user@example.com',
        password: 'WrongPassword123!'
      };

      supabase.auth.signInWithPassword.mockResolvedValue({
        data: null,
        error: {
          message: 'Invalid login credentials'
        }
      });

      await loginRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Invalid login credentials'
      });
    });

    // 5. Test user not found
    test('should return 401 error when user does not exist', async () => {
      req.body = {
        email: 'nonexistent@example.com',
        password: 'SomePassword123!'
      };

      supabase.auth.signInWithPassword.mockResolvedValue({
        data: null,
        error: {
          message: 'Invalid login credentials'
        }
      });

      await loginRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Invalid login credentials'
      });
    });

    // 6. Test account disabled
    test('should handle disabled accounts', async () => {
      req.body = {
        email: 'disabled@example.com',
        password: 'ValidPassword123!'
      };

      supabase.auth.signInWithPassword.mockResolvedValue({
        data: null,
        error: {
          message: 'User account is disabled'
        }
      });

      await loginRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'User account is disabled'
      });
    });

    // 7. Test server error during login
    test('should handle server errors during login', async () => {
      req.body = {
        email: 'user@example.com',
        password: 'ValidPassword123!'
      };

      supabase.auth.signInWithPassword.mockResolvedValue({
        data: null,
        error: {
          message: 'Internal server error'
        }
      });

      await loginRoute(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Internal server error'
      });
    });

    // 8. Test session token is returned
    test('should include both access and refresh tokens in response', async () => {
      req.body = {
        email: 'user@example.com',
        password: 'CorrectPassword123!'
      };

      supabase.auth.signInWithPassword.mockResolvedValue({
        data: {
          session: {
            access_token: 'access_token_xyz',
            refresh_token: 'refresh_token_xyz',
            expires_in: 3600,
            token_type: 'bearer'
          },
          user: {
            id: 'user-456',
            email: 'user@example.com'
          }
        },
        error: null
      });

      await loginRoute(req, res);

      const response = res.json.mock.calls[0][0];
      expect(response.session.access_token).toBe('access_token_xyz');
      expect(response.session.refresh_token).toBe('refresh_token_xyz');
      expect(response.session.expires_in).toBe(3600);
    });
  });
});
