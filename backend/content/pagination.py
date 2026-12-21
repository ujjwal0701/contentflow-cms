from math import ceil

from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class StandardPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        page_size = self.get_page_size(self.request) or self.page_size
        total_count = self.page.paginator.count
        return Response(
            {
                'count': total_count,
                'total_pages': ceil(total_count / page_size) if total_count else 1,
                'current_page': self.page.number,
                'page_size': page_size,
                'next': self.get_next_link(),
                'previous': self.get_previous_link(),
                'results': data,
            }
        )
