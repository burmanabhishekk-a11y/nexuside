import { app } from 'electron';

export interface WorkflowOptions {
  type: 'code_review' | 'database_operation' | 'custom';
  payload: Record<string, any>;
  webhookUrl?: string; // Optional override
}

/**
 * Service to manage and trigger n8n workflows
 */
export class WorkflowService {
  private defaultWebhookUrl: string | undefined;

  constructor() {
    this.defaultWebhookUrl = process.env.N8N_WEBHOOK_URL;
  }

  /**
   * Set default webhook URL
   */
  setWebhookUrl(url: string) {
    this.defaultWebhookUrl = url;
  }

  /**
   * Trigger a workflow
   */
  async trigger(options: WorkflowOptions): Promise<any> {
    const url = options.webhookUrl || this.defaultWebhookUrl;
    
    if (!url) {
      throw new Error('n8n Webhook URL not configured');
    }

    try {
      console.log(`[WorkflowService] Triggering ${options.type} workflow at ${url}`);
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Source': 'Nexus-IDE',
          'X-Workflow-Type': options.type,
        },
        body: JSON.stringify({
          type: options.type,
          timestamp: new Date().toISOString(),
          payload: options.payload,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Workflow trigger failed: ${response.status} - ${errorText}`);
      }

      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        return await response.json();
      } else {
        return await response.text();
      }
    } catch (error) {
      console.error('[WorkflowService] Error triggering workflow:', error);
      throw error;
    }
  }

  /**
   * Trigger Code Review
   */
  async triggerCodeReview(files: { path: string; content: string }[], context?: string): Promise<any> {
    return this.trigger({
      type: 'code_review',
      payload: {
        files,
        context,
      },
    });
  }

  /**
   * Trigger Database Operation
   */
  async triggerDatabaseOperation(operation: string, params?: any): Promise<any> {
    return this.trigger({
      type: 'database_operation',
      payload: {
        operation,
        params,
      },
    });
  }
}

export const workflowService = new WorkflowService();
