
// Standalone test for Agent Logic to avoid import issues
console.log('--- Testing AI Agent Logic (Standalone) ---');

// MOCK TYPES
interface AgentTask {
    id: string;
    input: string;
    description: string;
    status: string;
    agentName: string;
    result?: string;
    error?: string;
    completedAt?: Date;
}

// MOCK AGENT MANAGER & BASE AGENT LOGIC
class MockBaseAgent {
    name: string;
    tools: Map<string, any>;

    constructor(name: string) {
        this.name = name;
        this.tools = new Map();
        this.tools.set('write_file', (args: any) => `Written to ${args.path}`);
        this.tools.set('read_file', (args: any) => `Content of ${args.path}: Hello World`);
    }

    async run(task: AgentTask): Promise<any> {
        console.log(`[${this.name}] Running task: ${task.input}`);
        
        // SIMULATE REACT LOOP
        let steps = 0;
        let finalResult = '';
        
        // Step 1: LLM decides to write file
        console.log(`[${this.name}] Thought: I need to write a file.`);
        console.log(`[${this.name}] Action: write_file`);
        let toolResult = this.tools.get('write_file')({ path: 'test.txt', content: 'Hello World' });
        console.log(`[${this.name}] Observation: ${toolResult}`);

        // Step 2: LLM decides to read file
        console.log(`[${this.name}] Thought: I need to verify the file.`);
        console.log(`[${this.name}] Action: read_file`);
        toolResult = this.tools.get('read_file')({ path: 'test.txt' });
        console.log(`[${this.name}] Observation: ${toolResult}`);

        // Step 3: LLM provides final answer
        finalResult = 'File created and verified.';
        console.log(`[${this.name}] Final Answer: ${finalResult}`);

        return {
            success: true,
            result: finalResult
        };
    }
}

class MockAgentManager {
    agents: Map<string, MockBaseAgent> = new Map();

    registerAgent(name: string) {
        this.agents.set(name, new MockBaseAgent(name));
    }

    async createTask(agentName: string, input: string): Promise<AgentTask> {
        return {
            id: 'task-1',
            input,
            description: input,
            status: 'pending',
            agentName
        };
    }

    async executeTask(taskId: string, task: AgentTask) {
        const agent = this.agents.get(task.agentName);
        if (agent) {
            return await agent.run(task);
        }
    }
}

async function runTest() {
    const manager = new MockAgentManager();
    manager.registerAgent('coder');

    const task = await manager.createTask('coder', 'Create and verify file');
    const result = await manager.executeTask(task.id, task);

    console.log('\n--- Result ---');
    console.log(JSON.stringify(result, null, 2));
}

runTest().catch(console.error);
