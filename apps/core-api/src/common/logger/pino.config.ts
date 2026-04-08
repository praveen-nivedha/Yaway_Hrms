import { RequestMethod } from '@nestjs/common';
import { IncomingMessage } from 'http';
import { Params } from 'nestjs-pino';

type PinoRequest = IncomingMessage & {
  id?: string | number;
  method?: string;
  url?: string;
  remoteAddress?: string;
  requestId?: string;
};

export const pinoConfig: Params = {
  forRoutes: [{ path: '/{*path}', method: RequestMethod.ALL }],
  pinoHttp: {
    level: process.env.LOG_LEVEL ?? 'info',
    transport:
      process.env.NODE_ENV !== 'production'
        ? {
            target: 'pino-pretty',
            options: { colorize: true, singleLine: true },
          }
        : undefined,
    serializers: {
      req(req: PinoRequest) {
        return {
          id: req.id,
          method: req.method,
          url: req.url,
          remoteAddress: req.remoteAddress ?? req.socket.remoteAddress,
        };
      },
    },
    genReqId: (req: PinoRequest) => {
      const header = req.headers['x-request-id'];
      return (
        req.requestId ??
        (Array.isArray(header) ? header[0] : header) ??
        req.id ??
        'unknown-request'
      );
    },
    redact: ['req.headers.authorization', 'req.headers.cookie'],
  },
};
