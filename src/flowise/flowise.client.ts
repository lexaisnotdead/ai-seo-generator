import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';

@Injectable()
export class FlowiseClient {
  private readonly logger = new Logger(FlowiseClient.name);
  private readonly http: AxiosInstance;
  private readonly apiUrl: string;

  constructor() {
    const apiUrl = process.env.FLOWISE_API_URL;
    if (!apiUrl) {
      throw new Error('FLOWISE_API_URL env variable is not set');
    }
    this.apiUrl = apiUrl;

    const timeoutMs = parseInt(process.env.FLOWISE_TIMEOUT_MS ?? '15000', 10);

    this.http = axios.create({
      timeout: timeoutMs,
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.FLOWISE_API_KEY
          ? { Authorization: `Bearer ${process.env.FLOWISE_API_KEY}` }
          : {}),
      },
    });
  }

  /**
   * Send a question/prompt to the Flowise prediction endpoint.
   * Returns raw text from the response.
   */
  async predict(question: string): Promise<string> {
    this.logger.debug(`Calling Flowise: ${this.apiUrl}`);

    try {
      const response = await this.http.post<{ text?: string; output?: string }>(
        this.apiUrl,
        { question },
      );

      // Flowise returns { text: "..." } or { output: "..." } depending on flow type
      const raw = response.data?.text ?? response.data?.output ?? '';

      if (!raw.trim()) {
        throw new Error('Flowise returned an empty response');
      }

      return raw;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          this.logger.error('Flowise request timed out');
          throw new ServiceUnavailableException('Generation service timed out. Please retry.');
        }
        this.logger.error(`Flowise HTTP error: ${error.response?.status} – ${error.message}`);
        throw new ServiceUnavailableException('Generation service unavailable');
      }

      this.logger.error(`Flowise error: ${(error as Error).message}`);
      throw new ServiceUnavailableException((error as Error).message);
    }
  }
}
