import { environment } from './environment';

describe('environment', () => {
  it('uses the development file in tests', () => {
    expect(environment.apiOrigin).toBe('https://localhost:7100');
  });

  it('builds apiUrl from apiOrigin', () => {
    expect(environment.apiUrl).toBe(`${environment.apiOrigin}/api/courses`);
  });
});
