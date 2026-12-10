/**
 * Tests for the ToS;DR service
 * Ensures API queries, data mapping, and error handling work correctly
 */
const { queryTosdr } = require('../src/services/tosdr');
const axios = require('axios');

jest.mock('axios');

describe('ToS;DR Service', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  // 1. Test successful domain query
  test('should fetch and parse ToS;DR data for a valid domain', async () => {
    const mockSearchResponse = {
      data: {
        parameters: {
          services: [
            {
              id: 123,
              name: 'Google',
              urls: ['google.com'],
              is_comprehensively_reviewed: true,
              rating: { letter: 'C' }
            }
          ]
        }
      }
    };

    const mockServiceResponse = {
      data: {
        parameters: {
          rating: { score: 45 },
          points: [
            {
              status: 'approved',
              title: 'Data Collection',
              case: {
                description: 'Collects extensive user data',
                topic_id: 41,
                classification: 'bad'
              }
            },
            {
              status: 'approved',
              title: 'Security Practices',
              case: {
                description: 'Uses encryption for data at rest',
                topic_id: 31,
                classification: 'good'
              }
            }
          ]
        }
      }
    };

    axios.get
      .mockResolvedValueOnce(mockSearchResponse)
      .mockResolvedValueOnce(mockServiceResponse);

    const result = await queryTosdr('google.com');

    expect(result).toEqual({
      name: 'Google',
      tosdrGrade: 'C',
      tosdrScore: 45,
      clauses: [
        expect.objectContaining({
          source: 'tosdr',
          title: 'Data Collection',
          category: 'dataSharing',
          classification: 'bad',
          riskLevel: 'high'
        }),
        expect.objectContaining({
          source: 'tosdr',
          title: 'Security Practices',
          category: 'security',
          classification: 'good',
          riskLevel: 'low'
        })
      ]
    });

    expect(axios.get).toHaveBeenCalledTimes(2);
  });

  // 2. Test domain not found
  test('should return null when domain is not in ToS;DR database', async () => {
    const mockSearchResponse = {
      data: {
        parameters: {
          services: []
        }
      }
    };

    axios.get.mockResolvedValueOnce(mockSearchResponse);

    const result = await queryTosdr('unknowndomain.fake');

    expect(result).toBeNull();
  });

  // 3. Test API timeout handling
  test('should handle timeout error gracefully', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      axios.get.mockRejectedValueOnce(new Error('timeout of 8000ms exceeded'));
  
      const result = await queryTosdr('timeout.com');
  
      expect(result).toBeNull();
      expect(errorSpy).toHaveBeenCalledWith(
        'ToS;DR query failed:',
        expect.any(String)
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  // 4. Test fallback to non-reviewed service
  test('should fallback to non-comprehensively-reviewed service if available', async () => {
    const mockSearchResponse = {
      data: {
        parameters: {
          services: [
            {
              id: 456,
              name: 'SomeService',
              urls: ['someservice.com'],
              is_comprehensively_reviewed: false,
              rating: { letter: 'D' }
            }
          ]
        }
      }
    };

    const mockServiceResponse = {
      data: {
        parameters: {
          rating: { score: 30 },
          points: []
        }
      }
    };

    axios.get
      .mockResolvedValueOnce(mockSearchResponse)
      .mockResolvedValueOnce(mockServiceResponse);

    const result = await queryTosdr('someservice.com');

    expect(result).toBeDefined();
    expect(result.name).toBe('SomeService');
  });

  // 5. Test category mapping
  test('should correctly map ToS;DR topic IDs to our categories', async () => {
    const mockSearchResponse = {
      data: {
        parameters: {
          services: [
            {
              id: 999,
              name: 'TestService',
              urls: ['test.com'],
              is_comprehensively_reviewed: true,
              rating: { letter: 'A' }
            }
          ]
        }
      }
    };

    const mockServiceResponse = {
      data: {
        parameters: {
          rating: { score: 95 },
          points: [
            { status: 'approved', title: 'Cookies', case: { topic_id: 25, classification: 'bad' } },
            { status: 'approved', title: 'User Rights', case: { topic_id: 27, classification: 'good' } },
            { status: 'approved', title: 'GDPR', case: { topic_id: 44, classification: 'good' } },
            { status: 'approved', title: 'Third Parties', case: { topic_id: 48, classification: 'neutral' } }
          ]
        }
      }
    };

    axios.get
      .mockResolvedValueOnce(mockSearchResponse)
      .mockResolvedValueOnce(mockServiceResponse);

    const result = await queryTosdr('test.com');

    expect(result.clauses[0].category).toBe('thirdParties'); // topic 25 -> cookies -> thirdParties
    expect(result.clauses[1].category).toBe('userRights');   // topic 27
    expect(result.clauses[2].category).toBe('userRights');   // topic 44
    expect(result.clauses[3].category).toBe('thirdParties'); // topic 48
  });

  // 6. Test classification to risk level mapping
  test('should correctly convert classification to risk level', async () => {
    const mockSearchResponse = {
      data: {
        parameters: {
          services: [{ id: 1, name: 'Test', urls: ['test.com'], is_comprehensively_reviewed: true, rating: { letter: 'B' } }]
        }
      }
    };

    const mockServiceResponse = {
      data: {
        parameters: {
          rating: { score: 60 },
          points: [
            { status: 'approved', title: 'Good', case: { topic_id: 31, classification: 'good' } },
            { status: 'approved', title: 'Neutral', case: { topic_id: 32, classification: 'neutral' } },
            { status: 'approved', title: 'Bad', case: { topic_id: 33, classification: 'bad' } },
            { status: 'approved', title: 'Blocker', case: { topic_id: 34, classification: 'blocker' } }
          ]
        }
      }
    };

    axios.get
      .mockResolvedValueOnce(mockSearchResponse)
      .mockResolvedValueOnce(mockServiceResponse);

    const result = await queryTosdr('test.com');

    expect(result.clauses[0].riskLevel).toBe('low');      // good -> low
    expect(result.clauses[1].riskLevel).toBe('medium');   // neutral -> medium
    expect(result.clauses[2].riskLevel).toBe('high');     // bad -> high
    expect(result.clauses[3].riskLevel).toBe('high');     // blocker -> high
  });

  // 7. Test filtering of unapproved clauses
  test('should ignore unapproved clauses from ToS;DR', async () => {
    const mockSearchResponse = {
      data: {
        parameters: {
          services: [{ id: 1, name: 'Test', urls: ['test.com'], is_comprehensively_reviewed: true, rating: { letter: 'B' } }]
        }
      }
    };

    const mockServiceResponse = {
      data: {
        parameters: {
          rating: { score: 50 },
          points: [
            { status: 'approved', title: 'Approved', case: { topic_id: 31, classification: 'good' } },
            { status: 'rejected', title: 'Rejected', case: { topic_id: 32, classification: 'bad' } },
            { status: 'pending', title: 'Pending', case: { topic_id: 33, classification: 'neutral' } }
          ]
        }
      }
    };

    axios.get
      .mockResolvedValueOnce(mockSearchResponse)
      .mockResolvedValueOnce(mockServiceResponse);

    const result = await queryTosdr('test.com');

    expect(result.clauses).toHaveLength(1);
    expect(result.clauses[0].title).toBe('Approved');
  });

  // 8. Test handling of missing points data
  test('should handle missing or empty points array gracefully', async () => {
    const mockSearchResponse = {
      data: {
        parameters: {
          services: [{ id: 1, name: 'Test', urls: ['test.com'], is_comprehensively_reviewed: true, rating: { letter: 'C' } }]
        }
      }
    };

    const mockServiceResponse = {
      data: {
        parameters: {
          rating: { score: 40 },
          points: undefined
        }
      }
    };

    axios.get
      .mockResolvedValueOnce(mockSearchResponse)
      .mockResolvedValueOnce(mockServiceResponse);

    const result = await queryTosdr('test.com');

    expect(result).toBeDefined();
    expect(result.clauses).toEqual([]);
  });

  // ToS;DR's search is fuzzy, so results must be checked against what was searched for
  describe('choosing the right service', () => {
    const box = { id: 3848, name: 'Box', urls: ['box.com'], is_comprehensively_reviewed: false, rating: { letter: 'D' } };
    const dropbox = { id: 270, name: 'Dropbox', urls: ['dropbox.com', 'www.dropbox.com'], is_comprehensively_reviewed: true, rating: { letter: 'D' } };

    const search = (services, domain) => {
      axios.get
        .mockResolvedValueOnce({ data: { parameters: { services } } })
        .mockResolvedValueOnce({ data: { parameters: { points: [] } } });
      return queryTosdr(domain);
    };

    afterEach(() => {
      axios.get.mockReset();
    });

    // 9. The original bug: box.com returned Dropbox, because Dropbox is reviewed and Box isn't
    test('should choose the matching service over a reviewed service with a similar name', async () => {
      const result = await search([box, dropbox], 'box.com');

      expect(result.name).toBe('Box');
      expect(axios.get.mock.calls[1][0]).toContain('id=3848');
    });

    // 10. A wrong company must not be returned when nothing matches
    test('should return null when only similar services are found', async () => {
      const result = await search([dropbox], 'box.com');

      expect(result).toBeNull();
      expect(axios.get).toHaveBeenCalledTimes(1);
    });

    // 11. Different ways of typing the same address
    test.each(['https://www.box.com/login', 'WWW.BOX.COM'])('should match %s to Box', async (domain) => {
      const result = await search([dropbox, box], domain);

      expect(result.name).toBe('Box');
      expect(axios.get.mock.calls[0][0]).toContain('query=box.com');
    });

    // 12. Plain names
    test('should match a name typed without a domain ending', async () => {
      const result = await search([box, dropbox], 'dropbox');

      expect(result.name).toBe('Dropbox');
    });

    // 13. Reviewed services are still preferred when several match
    test('should prefer a reviewed service when more than one matches', async () => {
      const reviewed = { ...box, id: 1, name: 'Box (reviewed)', is_comprehensively_reviewed: true };
      const result = await search([box, reviewed], 'box.com');

      expect(result.name).toBe('Box (reviewed)');
    });
  });
});
