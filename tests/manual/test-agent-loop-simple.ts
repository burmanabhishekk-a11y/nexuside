
// Simplified test script using CommonJS require
console.log('--- Testing AI Agent Loop (Simplified) ---');

try {
    const { AgentManager } = require('../../src/backend/ai/agents/agent-manager.ts');
    const { AIEngine } = require('../../src/backend/ai/engine.ts');

    async function runTest() {
        // 1. Mock AI Engine & Provider
        const mockProvider = {
            id: 'openai',
            name: 'OpenAI',
            complete: async (params: any) => {
                console.log('\n[MockAI] Received request:', JSON.stringify(params.messages[params.messages.length - 1], null, 2));

                const lastMsg = params.messages[params.messages.length - 1].content;

                if (lastMsg.includes('Task: Create a file')) {
                    return {
                        content: `Thought: I need to create a file named 'hello_agent.txt' with the content 'Hello World'.
Action: write_file
Action Input: {"path": "${process.cwd().replace(/\\/g, '/')}/hello_agent.txt", "content": "Hello World"}`
                    };
                } else if (lastMsg.includes('Tool Output (write_file)')) {
                    return {
                        content: `Thought: File created successfully. Now I need to read it back to verify.
Action: read_file
Action Input: {"path": "${process.cwd().replace(/\\/g, '/')}/hello_agent.txt"}`
                    };
                } else if (lastMsg.includes('Tool Output (read_file)')) {
                    return {
                        content: `Thought: The file content is correct.
Final Answer: I have created the file 'hello_agent.txt' and verified its content is 'Hello World'.`
                    };
                }

                return { content: 'Idk' };
            },
            streamComplete: async () => { throw new Error('Not implemented'); }
        };

        const aiEngine = new AIEngine();
        // Hack to inject provider
        aiEngine.providers.set('openai', mockProvider);
        aiEngine.defaultProvider = 'openai';

        // 2. Initialize Manager
        const agentManager = new AgentManager(aiEngine);

        // 3. Create Task
        console.log('\n--- Creating Task ---');
        const task = await agentManager.createTask('coder', "Create a file named 'hello_agent.txt' with content 'Hello World' and then read it back.");

        // 4. Execute Task
        console.log('\n--- Executing Task ---');
        const result = await agentManager.executeTask(task.id);

        console.log('\n--- Result ---');
        console.log(JSON.stringify(result, null, 2));
    }

    runTest().catch(console.error);

} catch (err) {
    console.error('Failed to load modules:', err);
}
