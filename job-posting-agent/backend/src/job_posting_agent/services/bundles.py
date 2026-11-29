"""入口（HTTP、AI のツール）に渡すサービスのまとまり。"""

from dataclasses import dataclass

from .conversation import ConversationService
from .job_posting import JobPostingService
from .perspective import PerspectiveService
from .summary import SummaryService


@dataclass(frozen=True)
class AgentServices:
    """AI のツールから使うサービス。"""

    job_postings: JobPostingService
    summaries: SummaryService
    perspectives: PerspectiveService


@dataclass(frozen=True)
class HttpServices:
    """HTTP の入口から使うサービス。"""

    conversations: ConversationService
