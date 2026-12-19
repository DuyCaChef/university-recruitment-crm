import { ArgumentsHost, UnauthorizedException } from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();
  const originalClientUrl = process.env.CLIENT_URL;

  afterEach(() => {
    if (originalClientUrl === undefined) {
      delete process.env.CLIENT_URL;
    } else {
      process.env.CLIENT_URL = originalClientUrl;
    }
  });

  const createHost = (path: string) => {
    const response = {
      redirect: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const request = { path, url: path };
    const host = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as ArgumentsHost;

    return { host, response };
  };

  it('redirects wrong student-domain Google accounts to the unauthorized page', () => {
    process.env.CLIENT_URL = 'https://frontend.example';
    const { host, response } = createHost('/api/v1/auth/google/callback');
    const error = new UnauthorizedException({
      message: 'Student email required',
      errorCode: 'SSO_DOMAIN_FORBIDDEN',
    });

    filter.catch(error, host);

    expect(response.redirect).toHaveBeenCalledWith(
      303,
      'https://frontend.example/unauthorized?reason=student-account-required',
    );
    expect(response.json).not.toHaveBeenCalled();
  });

  it('keeps unrelated unauthorized responses as JSON', () => {
    const { host, response } = createHost('/api/v1/auth/me');

    filter.catch(new UnauthorizedException('Unauthorized'), host);

    expect(response.redirect).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.json).toHaveBeenCalled();
  });
});
