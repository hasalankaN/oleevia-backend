import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth() {
    return { status: 'ok', service: 'oleeviya-backend', time: new Date().toISOString() };
  }
}
