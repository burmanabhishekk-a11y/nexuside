
import { N8nProvider } from '../../src/backend/ai/providers/n8n';
import { CompletionOptions } from '../../src/backend/ai/types';

async function testN8n() {
  const provider = new N8nProvider();
  
  // Set a mock URL or real URL if available
  // In a real scenario, this would come from env vars
  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  
  if (!webhookUrl) {
    console.error('Error: N8N_WEBHOOK_URL environment variable is not set.');
    console.log('Please set it to a valid n8n webhook URL to test.');
    process.exit(1);
  }

  await provider.initialize(webhookUrl);
  
  console.log('n8n Provider Initialized:', provider.isAvailable());

  if (!provider.isAvailable()) {
    console.error('Provider not available');
    return;
  }

  const options: CompletionOptions = {
    model: 'n8n-workflow',
    messages: [
      { role: 'user', content: 'Hello from Nexus IDE test script!', id: '1', timestamp: Date.now() }
    ],
    temperature: 0.7,
  };

  try {
    console.log('Sending request to n8n...');
    const response = await provider.complete(options);
    console.log('Response received:', response);
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testN8n();
