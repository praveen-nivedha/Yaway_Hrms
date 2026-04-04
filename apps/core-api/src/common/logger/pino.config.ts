import { Params } from 'nestjs-pino';

export const pinoConfig: Params = {
  pinoHttp: {
    level: process.env.LOG_LEVEL ?? 'info',
    transport:
      process.env.NODE_ENV !== 'production'
        ? { target: 'pino-pretty', options: { colorize: true, singleLine: true } }
        : undefined,
    serializers: {
      req(req: any) {
        return { id: req.id, method: req.method, url: req.url, remoteAddress: req.remoteAddress };
      },
    },
    genReqId: (req: any) => req.requestId ?? req.headers['x-request-id'],
    redact: ['req.headers.authorization', 'req.headers.cookie'],
  },
};
