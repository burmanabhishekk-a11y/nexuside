
// Simplified test for Workflow Engine
console.log('--- Testing Workflow Engine (Simplified) ---');

// Mock types
interface AgentTask {
    id: string;
    result: string;
    success: boolean;
}

// Mock Agent Manager
class MockAgentManager {
    async createTask(agentName: string, input: string): Promise<AgentTask> {
        console.log(`[MockManager] Creating task for ${agentName}: ${input.substring(0, 50)}...`);
        return { id: 'task-' + Math.random(), result: '', success: true };
    }

    async executeTask(taskId: string): Promise<AgentTask> {
        console.log(`[MockManager] Executing task ${taskId}`);
        return { 
            id: taskId, 
            result: `Result for ${taskId}`, 
            success: true 
        };
    }
}

// Minimal Workflow Engine implementation for test
class WorkflowEngine {
    manager: MockAgentManager;

    constructor(manager: MockAgentManager) {
        this.manager = manager;
    }

    async runSequential(workflow: any, input: any) {
        console.log(`Starting workflow: ${workflow.name}`);
        const context = { ...input };

        for (const step of workflow.steps) {
            console.log(`Running step: ${step.name}`);
            
            // Simple interpolation
            let instruction = step.instruction;
            for (const key in context) {
                instruction = instruction.replace(`{{${key}}}`, context[key]);
            }

            const task = await this.manager.createTask(step.agentName, instruction);
            const result = await this.manager.executeTask(task.id);

            context[step.id] = result.result;
            console.log(`Step ${step.name} completed. Result: ${result.result}`);
        }
        
        return context;
    }
}

// Test Data
const WORKFLOW = {
    name: 'Test Flow',
    steps: [
        { id: 'step1', name: 'Step 1', agentName: 'architect', instruction: 'Plan for {{input}}' },
        { id: 'step2', name: 'Step 2', agentName: 'coder', instruction: 'Implement {{step1}}' }
    ]
};

async function runTest() {
    const manager = new MockAgentManager();
    const engine = new WorkflowEngine(manager);

    const result = await engine.runSequential(WORKFLOW, { input: 'Build a login page' });
    console.log('\n--- Final Context ---');
    console.log(JSON.stringify(result, null, 2));
}

runTest().catch(console.error);
