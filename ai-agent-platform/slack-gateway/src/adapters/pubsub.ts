import type { Topic } from "@google-cloud/pubsub";
import type { Job } from "../job.js";
import type { JobQueue } from "../ports.js";

export class PubSubJobQueue implements JobQueue {
  constructor(private readonly topic: Topic) {}

  async enqueue(job: Job): Promise<void> {
    await this.topic.publishMessage({ json: job, attributes: { jobId: job.jobId } });
  }
}
